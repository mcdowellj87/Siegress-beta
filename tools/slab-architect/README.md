# Slab Architect
Siegress construction tool using vanilla JavaScript, Vite, and the beta project's bundled Three.js r160. Matching OrbitControls and TransformControls are MIT-licensed upstream addons.

Start with `start.command` or `npm run dev`: http://127.0.0.1:5179. Build: `npm run build`. Checks: `npm test`.

## Select and construct
Click a slab to select it. Shift-click reliably adds or removes pieces in every tool mode. Selected items show a mint outline, including hidden edges. Shift-click assembly names in the compact assembly tree to select whole groups.

**Select / V** is the default tool: drag a box over pieces. **Lasso / L** lets you draw a freehand boundary around them. Both select slabs touched by the region, including hidden walls, and treat locked assemblies as whole units. Hold Shift while dragging to add pieces; Shift-click toggles individual pieces. Escape cancels a selection gesture or clears the selection. Selection does not move the camera or edit geometry.

- **Edit / 1:** drag any of six face dots; the opposite face stays fixed, including on rotated slabs.
- **Move / 2:** global-axis arrows. **Rotate / 3:** local rings. Both work on individual slabs, assemblies, and multiple selected pieces. Position and rotation can also be entered in the inspector.
- **Scale / 4:** drag gizmo handles. Individual slabs support axis scaling; assemblies and multiple selected pieces scale proportionally around their shared center to preserve rotated slab shapes. The Scale multiplier and Apply scale controls provide exact proportional changes (0.5 halves, 2 doubles). Dimensions cannot collapse below 0.001 m. Face handles in Edit remain available for reshaping individual slabs.
- **Group selection / ⌘G:** combine selected slabs and assemblies while retaining nested groups. Enter the new group's name first.
- **Ungroup / ⇧⌘G:** remove the selected outer groups, preserving their slabs and subassemblies. Explicit ungrouping also works on locked groups.
- **Lock assembly as one unit:** clicking any member selects the outermost locked unit. Move and Rotate affect every descendant. Unlock for individual slab edits.
- **Undo / ⌘Z**, **Redo / ⇧⌘Z** (also Ctrl+Y): restore construction edits. A drag is one step. History holds up to 100 edits in the current session, including imports, group changes, locks, finishes, dimensions, cloning and deletion. Selection and camera changes do not create undo steps.
- **D:** duplicate a selected slab. **Delete:** delete selected slabs or assemblies (including every nested slab). Undo restores deleted content. **Clone assembly:** independently clone a whole selected group and its descendants.
- Alt + left drag orbits; right drag pans; scroll zooms; **F** frames the selected pieces. Ordinary left drags select; in Edit they resize face handles, and in Move/Rotate they manipulate the gizmo.

Type dimensions and transforms in the slab inspector. Minimum dimension: 0.001 meter. Grid snapping is optional. Rotation mode has two choices: Free (the default), or By degrees with a Degree step such as 15 or 45. It applies to rotation rings and numeric rotation for slabs and assemblies. Jagged ink outlines can be toggled.

## Save and reuse
**Save assembly** saves the selected group and all subassemblies; with no group selected it saves the whole construction using the name field. **Add saved assembly** inserts any saved construction as a group, preserving coordinates (copies may initially overlap). Select the group and move it into place.

**Save master** saves all slabs and nested groups. **Open JSON** opens any supported save as the current construction, after confirmation. A saved master can itself be inserted into a later assembly, recursively.

Both save buttons retain the original `siegress-slab-architect` version 1 format. The flat `slabs` array includes every slab's actual world position, XYZ Euler rotation in radians, full dimensions, color, and finish. Optional `assemblyTree` metadata stores hierarchy and locks. Original flat saves and the intermediate master/assembly formats remain readable. Files are self-contained, with no external assembly paths. Opening a file never rewrites it.

Refresh always starts with only the starter slab. Save JSON before refreshing to keep your construction; undo history starts fresh on reload. Game integration is not included. Existing Siegress files are independent of the tool.

## Siegress beta location
This copy lives in `tools/slab-architect` inside Siegress (beta). Building JSON files are in `../../assets/buildings/`. The beta editor uses port 5179; the original dev editor can keep using 5178. Dependencies reuse the beta project installation.
