# Rebuilding PMR illustrations

Only the WebP sheets and attribution page in `public/pmr` ship with the app. The sheets are adaptations of Z-Anatomy, licensed CC BY-SA 4.0. See [credits](../../public/pmr/credits.html) for attribution and anatomy references.

Run from the project root with Python 3.11 and a C++17 compiler. The source model is pinned to a pre-2027 release. Use a private scratch directory for the intermediate Blender data and only load the pickle created locally by extract.py.

```sh
scripts="$PWD/tools/pmr"
cd "$(mktemp -d)"
python3.11 -m venv venv
. venv/bin/activate
python -m pip install bpy==4.3.0 numpy==1.26.4 pillow==13.0.0 scipy==1.17.1 trimesh==5.2.4
curl -fL https://raw.githubusercontent.com/Z-Anatomy/Models-of-human-anatomy/bed2eb03d00fa3b99a115c00557ac08033b76b85/Z-Anatomy.zip -o Z.zip
echo 'e029688545627bd0214b269e1063143abb580aad72b2c2445d6d8a9a0d9da736  Z.zip' | shasum -a 256 -c -
unzip Z.zip
python "$scripts/extract.py"
c++ -std=c++17 -O3 -ffast-math -shared -fPIC "$scripts/raster.cpp" -o raster.so
python "$scripts/bake.py"
```

Pass region IDs to bake.py to regenerate a subset. Run render.py for endpoint PNGs. Each sheet has 36 uniformly sampled poses ordered left to right then top to bottom, each 560 × 392. Review the neutral, intermediate and engaged poses for clipping and direction. World coordinates are millimetres with +Z superior, −Y anterior and −X on the subject's right. The bounds file records the source geometry for checking landmarks.

The atlas supplies geometry at rest. Joint angles and weights are authored for illustration. Surface textures suggest muscle structure but do not trace measured fascicle directions. The highlighted layer can show through overlying tissue. The poses do not simulate muscle force or prescribe range of motion.
