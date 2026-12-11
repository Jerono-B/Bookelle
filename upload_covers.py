import os
from pathlib import Path
import cloudinary
from cloudinary import uploader
from decouple import config

cloudinary.config(
    cloud_name=config("CLOUDINARY_CLOUD_NAME"),
    api_key=config("CLOUDINARY_API_KEY"),
    api_secret=config("CLOUDINARY_API_SECRET"),
)

MEDIA_DIR = Path("media")

image_extensions = {".jpg", ".jpeg", ".png", ".webp", ".gif"}

for file_path in MEDIA_DIR.rglob("*"):
    if file_path.is_file() and file_path.suffix.lower() in image_extensions:
        relative_path = file_path.relative_to(MEDIA_DIR).with_suffix("")
        public_id = f"media/{relative_path.as_posix()}"

        uploader.upload(
            str(file_path),
            public_id=public_id,
            overwrite=False,
            resource_type="image",
        )

        print(f"Uploaded: {file_path}")

print("Finished uploading covers!")
