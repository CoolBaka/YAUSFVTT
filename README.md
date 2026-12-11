# YAUS — Yet Another Universal System

An initial-phase 2d6 system for Foundry VTT 14.371.

## Development

```powershell
npm test
```

The implementation contract and acceptance criteria are in [DESIGN.md](DESIGN.md).

## Features

- Character and NPC sheets.
- Four stable base parameters plus GM-defined additional parameters.
- Character creation points, confirmation, EXP advancement, and refunds.
- Free-form ordinary/professional skills, features, and equipment.
- Custom 2d6 rolls with face mapping, critical results, modifiers, and optional difficulty.
- NPC Weak/Normal/Strong random generation.
- Native portrait and token artwork fields.
- Per-actor and global appearance settings.
- English and Russian localization.

## Installation during development

The repository can be linked or copied into Foundry's `Data/systems/yaus` directory.

## Installation through the Foundry package API

`system.json` is the canonical Foundry system manifest. `module.json` mirrors it
for API installers that require a `module.json` path; install it as a system,
not as a module. Keep both manifests identical when releasing a new version.
