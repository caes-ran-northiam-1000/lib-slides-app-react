#!/bin/bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ ! -f package.json || ! -d src/slides ]]; then
  echo "ERROR: Run this patch from the slides-app project root (package.json and src/slides are required)." >&2
  exit 1
fi

python3 - <<'PY'
from pathlib import Path
import shutil

changes = []

def edit(path, replacements):
    p = Path(path)
    if not p.exists():
        raise SystemExit(f"ERROR: Required file not found: {path}")
    old = p.read_text()
    new = old
    for before, after, description in replacements:
        if before in new:
            new = new.replace(before, after)
            changes.append(f"{path}: {description}")
        elif after in new:
            changes.append(f"{path}: already applied — {description}")
        else:
            raise SystemExit(f"ERROR: Could not safely locate expected code in {path}: {description}\nNo further files changed by this step.")
    if new != old:
        backup = p.with_suffix(p.suffix + ".before-slides-fix")
        if not backup.exists():
            shutil.copy2(p, backup)
        p.write_text(new)

# The store barrel omitted the hooks module, hiding all selector hooks from consumers.
p = Path('src/slides/store/index.ts')
if not p.exists():
    raise SystemExit('ERROR: src/slides/store/index.ts not found')
s = p.read_text()
if "export * from './hooks';" not in s:
    backup = p.with_suffix(p.suffix + '.before-slides-fix')
    if not backup.exists(): shutil.copy2(p, backup)
    p.write_text(s.rstrip() + "\n\nexport * from './hooks';\n")
    changes.append('src/slides/store/index.ts: re-export store hooks')
else:
    changes.append('src/slides/store/index.ts: hooks export already present')

edit('src/slides/editor/Canvas/SlideCanvas.tsx', [
    ("  type Point,\n", "", "remove Point from geometry imports"),
    ("import { hasTextBody, type Id, type Size, type SlideElement, type TextBody } from '../../core/types';",
     "import { hasTextBody, type Id, type Point, type Size, type SlideElement, type TextBody } from '../../core/types';",
     "import Point from core/types where it is declared"),
])
edit('src/slides/editor/Canvas/SelectionBox.tsx', [
    ("import type { Rect, ResizeHandle } from '../../core/geometry';\n", "import type { ResizeHandle } from '../../core/geometry';\nimport type { Rect } from '../../core/types';\n", "import Rect from core/types where it is declared"),
])
edit('src/slides/editor/EditorLayout.tsx', [
    ("import { EditorContext, type EditorContextValue, type EditorFeatures, type SaveStatus } from './EditorContext';",
     "import { EditorContext, useEditorContext, type EditorContextValue, type EditorFeatures, type SaveStatus } from './EditorContext';",
     "import useEditorContext used by status bar"),
])
edit('src/slides/adapters/storage/fileSystem.ts', [
    ("      [handle] = await picker().showOpenFilePicker!({ types: FILE_TYPES, multiple: false });",
     "      handle = (await picker().showOpenFilePicker!({ types: FILE_TYPES, multiple: false }))[0] ?? null;",
     "handle empty picker result safely"),
])
edit('src/slides/adapters/export/pptx.ts', [
    ("    if ('roundRect' in ctx) ctx.roundRect(sw / 2, sw / 2, W - sw, H - sw, Math.max(0, radius - sw / 2));\n    else ctx.rect(sw / 2, sw / 2, W - sw, H - sw);",
     "    ctx.roundRect(sw / 2, sw / 2, W - sw, H - sw, Math.max(0, radius - sw / 2));",
     "avoid TypeScript narrowing the Canvas context to never"),
])
edit('src/slides/core/history.ts', [
    ("present: applyPatches(history.present, entry.inversePatches),", "present: applyPatches(history.present as never, entry.inversePatches) as T,", "type Immer undo patch result"),
    ("present: applyPatches(history.present, entry.patches),", "present: applyPatches(history.present as never, entry.patches) as T,", "type Immer redo patch result"),
])
edit('src/slides/editor/Inspector/Inspector.tsx', [
    ("strokeEl && (strokeEl.type === 'line' || (strokeEl.type !== 'image' && strokeEl.stroke)) ? (strokeEl as { stroke: Stroke }).stroke : null;",
     "strokeEl ? (strokeEl as { stroke: Stroke }).stroke : null;",
     "remove impossible image comparison from narrowed text/shape/line union"),
])
edit('src/slides/present/useShowShortcuts.ts', [
    ("const jumpTimer = useRef<ReturnType<typeof setTimeout>>();", "const jumpTimer = useRef<ReturnType<typeof setTimeout> | null>(null);", "initialize timeout ref for current React typings"),
])

# Move dnd-kit attributes before explicit props so explicit role/tabIndex win.
edit('src/slides/editor/SlideList/SlideList.tsx', [
    ("        role=\"button\"\n        tabIndex={0}\n        className=\"sl-thumb__btn\"",
     "        {...attributes}\n        {...listeners}\n        role=\"button\"\n        tabIndex={0}\n        className=\"sl-thumb__btn\"",
     "put draggable attributes before explicit role and tabIndex"),
    ("        {...attributes}\n        {...listeners}\n      >", "      >", "remove duplicate trailing draggable attribute spreads"),
])

# Fix asynchronous Blob.arrayBuffer() reads in the storage contract tests.
p = Path('src/slides/adapters/__tests__/storageContract.ts')
if not p.exists(): raise SystemExit('ERROR: Required file not found: src/slides/adapters/__tests__/storageContract.ts')
s = p.read_text()
old = s
s = s.replace("new Uint8Array((await s.getAssetBlob(sharedId))!.arrayBuffer())", "new Uint8Array(await (await s.getAssetBlob(sharedId))!.arrayBuffer())")
s = s.replace("new Uint8Array((await s.getAssetBlob(newAssetId))!.arrayBuffer())", "new Uint8Array(await (await s.getAssetBlob(newAssetId))!.arrayBuffer())")
# Also normalize the round-trip assertion if it still uses a conditional expression.
s = s.replace("new Uint8Array((await t.getAssetBlob(meta.id))!.arrayBuffer())", "new Uint8Array(await (await t.getAssetBlob(meta.id))!.arrayBuffer())")
if s != old:
    backup = p.with_suffix(p.suffix + '.before-slides-fix')
    if not backup.exists(): shutil.copy2(p, backup)
    p.write_text(s)
    changes.append('src/slides/adapters/__tests__/storageContract.ts: await Blob.arrayBuffer() results')
else:
    changes.append('src/slides/adapters/__tests__/storageContract.ts: no matching obsolete Blob read found (check build output)')

print('Patch applied. Changes:')
for item in changes: print(' - ' + item)
print('\nBackups use the suffix .before-slides-fix')
PY

echo
echo "Patch files updated. Next run: npm run build"
