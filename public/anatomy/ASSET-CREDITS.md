# MEDORA 3D Anatomy — asset credits and licence

MEDORA's first 3D anatomy atlas uses the commercial-safe Z-Anatomy model export.

## Required attribution

- **Z-Anatomy — The libre 3D atlas of anatomy**, licensed under Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0).
  - Source models: https://github.com/Z-Anatomy/Models-of-human-anatomy
  - Project: https://www.z-anatomy.com/
- **BodyParts3D — The Database Center for Life Science (DBCLS)**, used as the underlying anatomical model/data source. The BodyParts3D data source is distributed under CC BY 4.0.
  - Source: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/
- The per-system glTF export and data preparation were obtained through the Open Anatomy Atlas project's documented data pipeline:
  - https://github.com/CognitionLabSNUC/open-anatomy-atlas
  - Its attribution and data notices are preserved in NOTICE.md.

## Licence and redistribution

The anatomical model assets and derivative structure manifest in this folder are distributed under **CC BY-SA 4.0**. If these model assets or derivatives are redistributed, retain attribution and distribute derivatives under the same licence.

This bundle was built using the Z-Anatomy **commercial-safe** option. It omits the inner-ear and kidney models identified by the upstream pipeline as non-commercial-only. Do not replace these files with the full non-commercial bundle unless the entire MEDORA distribution is explicitly restricted to non-commercial use and the licence obligations are met.

The Three.js viewer implementation in MEDORA is separate application code and is not a relicensing of the upstream anatomy model data.

## Scope

This dataset represents one adult male reference model. It is not a complete representation of female anatomy, paediatric anatomy, anatomical variation or every clinically relevant structure. MEDORA must keep this limitation visible in the user interface.
