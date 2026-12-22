"""Verify an incremental Dice Throne Offline release and build its ZIP."""

import argparse
import filecmp
from pathlib import Path
import shutil
import subprocess
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
MANIFEST_CHECK = ["node", "tools/build-offline-manifest.cjs", "--check"]


def published_files(repo):
    docs = repo / "docs"
    return {path.relative_to(docs) for path in docs.rglob("*") if path.is_file()}


def verify_overlay(repo):
    expected = published_files(ROOT)
    actual = published_files(repo)
    differences = expected ^ actual
    differences.update(
        name for name in expected & actual
        if not filecmp.cmp(ROOT / "docs" / name, repo / "docs" / name, shallow=False)
    )
    if differences:
        paths = "\n".join(f"  docs/{name.as_posix()}" for name in sorted(differences))
        raise ValueError(f"The patch would publish different files from this release:\n{paths}")


def build_patch(baseline, output, files):
    if baseline == ROOT or not (baseline / "docs/index.html").is_file():
        raise ValueError("Use a separate, complete copy of the previous release as the baseline.")
    if output.exists():
        raise ValueError(f"Output already exists: {output}")
    for name in files:
        source = ROOT / name
        if name.is_absolute() or ".." in name.parts or not source.is_file() or not source.resolve().is_relative_to(ROOT):
            raise ValueError(f"Expected a repository-relative release file: {name}")

    subprocess.run(MANIFEST_CHECK, cwd=ROOT, check=True)
    with tempfile.TemporaryDirectory(prefix="dice-throne-release-") as work:
        temporary = Path(work)
        archive = temporary / "patch.zip"
        with ZipFile(archive, "w", ZIP_DEFLATED, compresslevel=9) as patch:
            for name in files:
                patch.write(ROOT / name, name.as_posix())

        repo = temporary / "release"
        shutil.copytree(baseline, repo, ignore=shutil.ignore_patterns(".git"))
        with ZipFile(archive) as patch:
            patch.extractall(repo)
        verify_overlay(repo)
        subprocess.run(MANIFEST_CHECK, cwd=repo, check=True)
        tests = sorted(str(path.relative_to(repo)) for path in (repo / "tests").glob("*.test.cjs"))
        if not tests:
            raise ValueError("The assembled release has no tests. Check the baseline.")
        subprocess.run(["node", "--test", *tests], cwd=repo, check=True)

        with archive.open("rb") as verified, output.open("xb") as release:
            shutil.copyfileobj(verified, release)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", type=Path, help="complete directory of the previous release")
    parser.add_argument("output", type=Path, help="path for the new patch ZIP")
    parser.add_argument("files", metavar="FILE", type=Path, nargs="+", help="changed files relative to the repository root")
    args = parser.parse_args()
    try:
        build_patch(args.baseline.resolve(), args.output.resolve(), dict.fromkeys(args.files))
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Release blocked: {error}\n")
    print(f"Verified release patch written to {args.output.resolve()}")


if __name__ == "__main__":
    main()
