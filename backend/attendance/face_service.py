"""
Face recognition service — per-course model training and recognition.
"""
import io
import logging
import pickle
import numpy as np
from pathlib import Path
from django.conf import settings

logger = logging.getLogger(__name__)

try:
    import face_recognition
    FACE_RECOGNITION_AVAILABLE = True
except ImportError:
    FACE_RECOGNITION_AVAILABLE = False

MODELS_DIR = Path(settings.MEDIA_ROOT) / "face_models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)


def _model_path(course_id: int) -> Path:
    return MODELS_DIR / f"course_{course_id}.pkl"


def _load_image_array(img_path: str):
    """
    Load an image and return a numpy array that dlib accepts.
    Uses face_recognition's own loader which handles all edge cases.
    Falls back to Pillow re-encode if the direct load fails.
    """
    from PIL import Image as PILImage
    import tempfile, os

    # First try face_recognition's own loader directly
    try:
        arr = face_recognition.load_image_file(img_path)
        if arr.ndim == 3 and arr.shape[2] == 3:
            return np.ascontiguousarray(arr, dtype=np.uint8)
    except Exception:
        pass

    # Fallback: re-encode through Pillow to a temp file, then load
    pil_img = PILImage.open(img_path).convert("RGB")
    tmp = tempfile.NamedTemporaryFile(suffix=".jpg", delete=False)
    try:
        pil_img.save(tmp.name, format="JPEG", quality=95, subsampling=0)
        tmp.close()
        arr = face_recognition.load_image_file(tmp.name)
        return np.ascontiguousarray(arr, dtype=np.uint8)
    finally:
        try:
            os.unlink(tmp.name)
        except Exception:
            pass


def train_course_model(course_id: int) -> dict:
    """
    Train face encodings for all students registered for a course.
    Returns {"model_path", "trained", "skipped", "total_encodings"}
    """
    if not FACE_RECOGNITION_AVAILABLE:
        raise RuntimeError("face_recognition library not installed.")

    from courses.models import CourseRegistration

    registrations = CourseRegistration.objects.filter(
        course_id=course_id, status="offered"
    ).select_related("student").prefetch_related("student__face_images")

    encodings = []
    labels = []
    trained = 0
    skipped = 0

    for reg in registrations:
        profile = reg.student
        face_images = profile.face_images.all()

        if not face_images.exists():
            skipped += 1
            continue

        student_encoded = False
        for face_img in face_images:
            try:
                image = _load_image_array(face_img.image.path)

                # Detect locations first — calling face_encodings on an image
                # with no face raises "Unsupported image type" in some dlib builds
                locations = face_recognition.face_locations(image)
                if not locations:
                    logger.debug(
                        f"No face detected in image {face_img.id} "
                        f"for student {profile.matric_number}"
                    )
                    continue

                found = face_recognition.face_encodings(image, known_face_locations=locations)
                if found:
                    encodings.append(found[0])
                    labels.append(profile.id)
                    student_encoded = True

            except Exception as e:
                logger.warning(
                    f"Skipping image {face_img.id} for student "
                    f"{profile.matric_number}: {e} (path={face_img.image.path})"
                )
                continue

        if student_encoded:
            trained += 1
        else:
            skipped += 1

    model_data = {"encodings": encodings, "labels": labels}
    path = _model_path(course_id)
    with open(path, "wb") as f:
        pickle.dump(model_data, f)

    return {
        "model_path": str(path),
        "trained": trained,
        "skipped": skipped,
        "total_encodings": len(encodings),
    }


def recognize_faces_for_course(course_id: int, frame_bytes: bytes) -> list[int]:
    """
    Given a JPEG frame, return list of matched StudentProfile IDs.
    """
    if not FACE_RECOGNITION_AVAILABLE:
        return []

    path = _model_path(course_id)
    if not path.exists():
        return []

    with open(path, "rb") as f:
        model_data = pickle.load(f)

    known_encodings = model_data.get("encodings", [])
    known_labels = model_data.get("labels", [])
    if not known_encodings:
        return []

    # Use tolerance from system settings
    try:
        from system_settings.models import SystemSettings
        tolerance = SystemSettings.get().face_recognition_tolerance
    except Exception:
        tolerance = 0.5

    import cv2
    nparr = np.frombuffer(frame_bytes, np.uint8)
    frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if frame is None:
        return []
    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    rgb_frame = np.ascontiguousarray(rgb_frame, dtype=np.uint8)

    locations = face_recognition.face_locations(rgb_frame)
    if not locations:
        logger.warning(f"[RECOGNIZE] course={course_id} — no face detected in frame")
        return []

    face_encodings_list = face_recognition.face_encodings(rgb_frame, known_face_locations=locations)
    logger.warning(
        f"[RECOGNIZE] course={course_id} faces_in_frame={len(locations)} "
        f"known_encodings={len(known_encodings)} tolerance={tolerance}"
    )

    matched_ids = []
    for encoding in face_encodings_list:
        distances = face_recognition.face_distance(known_encodings, encoding)
        min_dist = float(min(distances)) if len(distances) else 999
        logger.warning(f"[RECOGNIZE] min_distance={min_dist:.3f}")
        matches = face_recognition.compare_faces(known_encodings, encoding, tolerance=tolerance)
        if True in matches:
            idx = matches.index(True)
            matched_ids.append(known_labels[idx])
            logger.warning(f"[RECOGNIZE] MATCH → profile_id={known_labels[idx]}")

    return list(set(matched_ids))
