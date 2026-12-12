"""Compatibility entry point for the single integrated local preview server."""
from pathlib import Path
from runpy import run_path

root = Path(__file__).resolve().parents[1]
run_path(str(root / 'scripts/serve-preview.py'), run_name='__main__')
