import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve('public/anatomy')
const modelRoot = path.join(root, 'models')
const glossary = JSON.parse(fs.readFileSync(path.join(root, 'glossary.json'), 'utf8'))

const systems = [
  { id: 'skeletal', label: 'Skeletal system' },
  { id: 'joints', label: 'Joints and ligaments' },
  { id: 'muscular', label: 'Muscular system' },
  { id: 'cardiovascular', label: 'Cardiovascular system' },
  { id: 'lymphatic', label: 'Lymphatic system' },
  { id: 'nervous', label: 'Nervous system' },
  { id: 'visceral', label: 'Organs and viscera' },
]

const structures = []
for (const system of systems) {
  const file = path.join(modelRoot, `${system.id}.glb`)
  const buffer = fs.readFileSync(file)
  if (buffer.toString('ascii', 0, 4) !== 'glTF') {
    throw new Error(`Invalid GLB asset: ${system.id}`)
  }
  const jsonLength = buffer.readUInt32LE(12)
  const document = JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength))

  for (const node of document.nodes ?? []) {
    if (typeof node.mesh !== 'number') continue
    const name = node.name ?? document.meshes?.[node.mesh]?.name
    if (!name || [...name].every((character) => character === '?')) continue
    const sideMatch = name.match(/\.(l|r)$/i)
    const baseName = name.replace(/\.(l|r)$/i, '')
    const entry =
      glossary[baseName.toLocaleLowerCase()] ?? glossary[name.toLocaleLowerCase()]
    structures.push({
      id: `${system.id}:${name}`,
      name: baseName,
      modelName: name,
      displayName: sideMatch
        ? `${sideMatch[1].toLowerCase() === 'l' ? 'Left' : 'Right'} ${baseName}`
        : baseName,
      side: sideMatch ? (sideMatch[1].toLowerCase() === 'l' ? 'left' : 'right') : null,
      system: system.id,
      systemLabel: system.label,
      latin: entry?.la ?? null,
      definition: entry?.def?.text ?? null,
      sourceUrl: entry?.def?.url ?? null,
    })
  }
}

structures.sort((a, b) => a.displayName.localeCompare(b.displayName))
const output = {
  generatedAt: new Date().toISOString(),
  source: 'Z-Anatomy (CC BY-SA 4.0), based on BodyParts3D',
  modelScope:
    'One adult male reference model. Not a representation of all anatomical variation.',
  systems,
  count: structures.length,
  structures,
}
fs.writeFileSync(path.join(root, 'structures.json'), JSON.stringify(output))
console.log(
  `Wrote ${structures.length} named anatomy structures across ${systems.length} systems.`,
)
for (const system of systems) {
  console.log(
    `${system.label}: ${structures.filter((item) => item.system === system.id).length}`,
  )
}
