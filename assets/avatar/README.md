# Teacher avatar model

`teacher.glb` is the 3D teacher rendered by
`components/TeacherAvatar/TeacherAvatar3D.tsx`. It's a Ready Player Me-style
avatar whose facial rig must include:

- the 15 **Oculus viseme** morph targets (`viseme_sil`, `viseme_PP`,
  `viseme_FF`, `viseme_TH`, `viseme_DD`, `viseme_kk`, `viseme_CH`,
  `viseme_SS`, `viseme_nn`, `viseme_RR`, `viseme_aa`, `viseme_E`, `viseme_I`,
  `viseme_O`, `viseme_U`) — these drive lip sync;
- the **ARKit** blendshapes used for expression (`eyeBlinkLeft`,
  `eyeBlinkRight`, `mouthSmileLeft`, `mouthSmileRight`, `browInnerUp`,
  `mouthFrownLeft`/`Right`);
- meshes named `Wolf3D_Head` and `Wolf3D_Teeth` (the RPM convention) and a
  skeleton node named `Head` (drives nod/tilt/shake poses).

## Swapping in your own avatar

1. Create an avatar at https://readyplayer.me (half-body recommended — smaller
   than the current full-body default).
2. Download it with the morph targets included (and optionally reduced size):

   ```
   https://models.readyplayer.me/<avatarId>.glb?morphTargets=ARKit,Oculus%20Visemes&meshLod=1&textureAtlas=1024
   ```

3. Replace `assets/avatar/teacher.glb`. As long as the morph-target and mesh
   names above are present, no code changes are needed.

## Provenance of the default model

The committed default originates from the MIT-licensed
[TalkingHead](https://github.com/met4citizen/TalkingHead) project's demo
avatar (`avatars/brunette.glb`), an RPM-derived export carrying the full
ARKit + Oculus Visemes rig (verified by parsing the GLB's JSON chunk). Ready
Player Me avatars are subject to RPM's own asset terms — replace it with your
own RPM export before shipping to production stores.
