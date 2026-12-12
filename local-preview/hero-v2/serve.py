from pathlib import Path
from runpy import run_path


repository_root = Path(__file__).resolve().parents[2]
run_path(str(repository_root / 'scripts/serve-preview.py'), run_name='__main__')
