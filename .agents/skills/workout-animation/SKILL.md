---
name: workout-animation
description: Create, revise, or review 3D exercise demonstrations for Workoutapp and Tracker V2 using the approved silver athlete, reference footage, Blender rig, and studio spotlight. Use for human exercise motion, anatomy, and looping MOV or MP4 renders.
---

# Workout animation

Resolve paths from the Workoutapp folder containing Artwork and Tracker-V2. From this skill directory it is four levels up. If assets are unavailable, identify the missing file before claiming a match. Follow the user's latest changes over these defaults.

## Establish the reference

- Current athlete (approved December 28, 2026): a realistic man with medium golden skin, swept-back dark hair, sleeve tattoos on both arms, a chest tattoo and a small ankle tattoo, wearing a fitted black V-neck tee, black shorts and plain dark trainers with white soles and no logos. Use Character-Templates/Golden-Athlete in Workoutapp (front, side, back, face) as the primary reference. Set him in a plain dark charcoal studio with a soft touch of white overhead light and a soft floor shadow. All fifteen Tracker-V2 demos use him.
- Make new or revised demos with Dreamina (dreamina-canvas skill) on the "Demo Athlete Golden" canvas. Use Seedance 2.0 m2v with the "Golden Athlete" Element plus a motion-reference video. Prepare references and app clips with Artwork/demo-pipeline/pipeline.py: `ref` retimes a loop to a whole number of seconds (at least 4) and pads to an aspect of at least 9:16; `app` retimes to the exact frame count at 30 fps, crops to app size and can crossfade the loop seam. Prompts say silent, but Seedance still adds audio and sometimes fails an audio copyright check. Failed runs are refunded. If one fails twice, add a silent WAV as an audio reference. Ask the user to approve credits before generating.
- The previous silver mannequin (Character-Templates/Approved-Standing-and-Squat.png, approved December 26, 2026) and its Blender rigs are archived. Use them only if the user asks for the mannequin style.
- For a revision, inspect the exact version the user means. Preserve unrelated approved details.
- Use Artwork/Fitness-Sit-Up-Subtle.blend as a starting rig and Artwork/Sit-up-Subtle.mov as a motion reference. The approved image is a design target. Its approval does not extend to existing rigs or exercise drafts.
- When establishing or revising the athlete, render actual standing and deep-squat test frames from the working rig. Compare them side by side with the approved image at matching scale and camera angle. Resolve visible differences before the full render. Identify concept art and rig renders clearly when presenting them.
- Review any supplied MOV across a full rep. Check orientation, select a clean cycle, and compare timestamps for setup, early movement, midpoint, peak, return, and settling. Track contact points, weight transfer, joint angles, grip and tempo. If footage is missing, use a clearly stated movement assumption where feasible. Never imply it was reviewed.
- Match the exercise variant. Prior motion examples in Artwork include Leg-raise-spotlight.mp4, Chin-up-v3.mp4 and Pull-up-v3.mp4. The pacer reference is Tracker-V2/assets/moves/burpee-1-pump.mp4, with two feet moving together, one push-up and a standing finish. Keep source recordings private and separate from app assets.

## Blender workflow

Use this workflow directly for new exercises and movement revisions. No second skill invocation is needed. Build new movement on an editable 3D character rig by default. Use existing videos for timing and appearance. Only use footage edits such as repeating a push-up when requested, and identify those outputs as video edits. If the rig or Blender is unavailable, explain the limitation before changing methods.

Resolve character sources and scripts below relative to Artwork. Save each candidate under Movement-Library/<Exercise>/Draft/<version>/ with a fresh version name. Keep texture paths valid when moving scripts. Pack or bundle dependencies so the blend reopens independently.

## Build and animate

1. Work on a copy in the new draft folder. Reuse the Blender model or adapt sit_subtle.py with Leg-raise-anatomy.png. Change output names and temporary directories before executing any copy, including preview runs. The original generator saves the blend even for a single frame.
2. Preserve the silver athletic build, natural waist and glute volume, proportionate shoulders, tapered arms, defined fingers, mint shorts and socks, and dark trainers with layered soles and mint laces. Keep shallow eye sockets without slits, a barely suggested nose bridge, and a soft neutral mouth.
3. Pose a connected skeleton in 3D. The sit-up script builds bent legs and temple hands into the rest pose. Adapt the rest mesh, grip, weights, contact constraints and joint targets for the new movement. Check fixed bone lengths and blend shoulders, elbows, hips and knees through the entire range.
4. Block key poses against footage. Lead with the body part initiating the action, ease direction changes, and let adjoining joints follow. Preserve motion-specific spine shape and torso volume. Lock planted feet or gripping hands. Add subtle secondary movement only where supported. Avoid drifting toward one knee, shrinking limbs, sliding shoes or a disconnected pelvis.
5. Match muscle engagement to effort. For pulling moves, ease tension at the bottom, engage arms, chest and core on ascent, briefly settle at the top and control the return. Respect grip differences. Avoid imposing that cadence on other exercises.
6. Frame the entire movement from a stable angle that shows joint paths. Match the dark studio, overhead spotlight, soft rim light and grounded shadows. Adapt sit_subtle_studio.py to the new framing, contact locations and timing. Its waist detection and shadow coordinates assume a floor sit-up.

## Refine the rig and timing

- Inspect the armature, joint pivots, bone hierarchy and skin weights in a working copy. Test extreme poses from front and side. Correct collapsing elbows, shoulders and hips with weight adjustments or corrective shape keys. Preserve muscle volume through contraction and release.
- Block the motion with stepped keys before smoothing. Use inverse kinematics for fixed hand and foot contacts, with pole targets to control elbow and knee direction. Match poses when switching to freely swinging limbs. For multi-pump burpees, key each descent and full press independently, hold the plank between presses and tuck only after the last extension.
- Convert to smooth curves and inspect timing in the Graph Editor or equivalent scripted curves. Remove overshoot, joint flips and unintended pauses. Compare position and velocity across the loop boundary. Check the exact count of complete repetitions and internal movements.
- Review a low-resolution motion preview before final materials and lighting. Reopen the saved scene and verify the athlete is poseable, animation keys are present and textures resolve. Keep the rig editable even when exporting baked motion.

## Inspect and deliver

- Render representative frames first. Inspect both sides and close-ups at transitions under final lighting. Correct clipping, texture seams, abrupt flexing and contact errors before rendering the full loop.
- Default to 30 fps. Choose duration and aspect from the exercise. The sit-up uses 72 frames at 1280 by 800. Update pose timing, compositor, frame ranges and encode_subtle.py together. Render one complete repeatable cycle without duplicating the closing frame. For alternating moves include both sides when needed.
- Decode the exported file, verify duration, frame count and dimensions, and inspect motion at normal and half speed including the loop boundary. Report checks that could not be performed.
- For a new render, provide a silent MOV, matching H.264 MP4 and editable Blender source. Link the preview and offer side-by-side comparison for revisions. For review-only requests, report findings without changing files.
- Preserve previous approvals. Treat new renders as candidates until the user approves them. Change Tracker-V2 assets or timing only when integration is requested. For integration follow Tracker-V2/V2.md, regenerate matching mobile sheets and stills, and verify the actual repetition count, frame grid and playback speed.
