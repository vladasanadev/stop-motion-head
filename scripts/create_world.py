"""Copy the browser starter into a new directory. Python standard library only."""
import argparse
import shutil
from pathlib import Path


def create_world(destination, source=None):
    source = Path(source) if source else Path(__file__).resolve().parents[1] / 'web'
    destination = Path(destination).expanduser().resolve()
    if destination.exists() and any(destination.iterdir()):
        raise ValueError(f'Refusing to overwrite a nonempty directory: {destination}')
    shutil.copytree(source, destination, dirs_exist_ok=True,
                    ignore=shutil.ignore_patterns('.vercel', '.DS_Store', 'node_modules'))
    return destination


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination')
    args = parser.parse_args()
    try:
        out = create_world(args.destination)
    except ValueError as e:
        parser.error(str(e))
    print(f'Created {out}\nServe it: python3 -m http.server 4173 --directory "{out}"\nOpen http://localhost:4173')


if __name__ == '__main__':
    main()
