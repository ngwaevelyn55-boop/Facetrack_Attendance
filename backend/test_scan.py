"""
Run this to diagnose face recognition issues.
Usage: python test_scan.py <course_id> <image_path>
"""
import os, sys
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
import django; django.setup()

course_id = int(sys.argv[1]) if len(sys.argv) > 1 else 1
test_image = sys.argv[2] if len(sys.argv) > 2 else None

from pathlib import Path
from django.conf import settings

model_path = Path(settings.MEDIA_ROOT) / "face_models" / f"course_{course_id}.pkl"
print(f"\n=== Model file: {model_path} ===")
print(f"Exists: {model_path.exists()}")

if not model_path.exists():
    print("ERROR: No model trained for this course. Run training first.")
    sys.exit(1)

import pickle
with open(model_path, "rb") as f:
    data = pickle.load(f)

encodings = data.get("encodings", [])
labels = data.get("labels", [])
print(f"Stored encodings: {len(encodings)}")
print(f"Unique student profile IDs: {set(labels)}")

if not encodings:
    print("ERROR: Model is empty — training produced no encodings.")
    sys.exit(1)

if not test_image:
    print("\nNo test image provided. Pass an image path as second argument.")
    print("e.g.: python test_scan.py 1 path/to/photo.jpg")
    sys.exit(0)

print(f"\n=== Testing recognition with: {test_image} ===")
import face_recognition
import numpy as np
from attendance.face_service import _load_image_array

try:
    image = _load_image_array(test_image)
    print(f"Image loaded: {image.shape}")
except Exception as e:
    print(f"ERROR loading image: {e}")
    sys.exit(1)

locs = face_recognition.face_locations(image)
print(f"Faces detected: {len(locs)}")
if not locs:
    print("No face detected in test image. Try a clearer photo.")
    sys.exit(1)

encs = face_recognition.face_encodings(image, known_face_locations=locs)
print(f"Encodings extracted: {len(encs)}")

for i, enc in enumerate(encs):
    distances = face_recognition.face_distance(encodings, enc)
    min_dist = min(distances)
    best_idx = distances.argmin()
    print(f"\nFace {i+1}: min distance={min_dist:.3f} (threshold=0.5)")
    print(f"  Best match: profile_id={labels[best_idx]}")
    if min_dist <= 0.5:
        print(f"  ✓ MATCH — profile {labels[best_idx]}")
    else:
        print(f"  ✗ NO MATCH (distance too high)")
        print(f"  All distances: {sorted(distances)[:5]}")
