#!/usr/bin/env python3
from PIL import Image
import os
import glob

# Change to models directory
os.chdir('frontend/src/assets/models')

# Find all 8K textures
textures_8k = glob.glob('*_8K-JPG*.*')

print(f"Found {len(textures_8k)} 8K textures to optimize...")

for texture_path in textures_8k:
    try:
        # Open image
        img = Image.open(texture_path)
        
        # Calculate new size (2K = 2048x2048)
        img_resized = img.resize((2048, 2048), Image.Resampling.LANCZOS)
        
        # Generate output filename
        output_path = texture_path.replace('_8K', '_2K')
        
        # Save with quality 85
        if output_path.endswith('.jpg'):
            img_resized.save(output_path, 'JPEG', quality=85, optimize=True)
        else:
            img_resized.save(output_path, optimize=True)
        
        print(f"✓ Created: {output_path}")
        
    except Exception as e:
        print(f"✗ Error processing {texture_path}: {e}")

print("\nOptimization complete!")
