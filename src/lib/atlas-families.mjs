/** Broad families so the atlas overview stays a map of neighborhoods, not 110 labels. */
export const FAMILIES = [
  {
    id: 'design',
    name: 'Design',
    hue: 28,
    domains: [
      'industrial-design', 'ui-color-design', 'design-theory', 'color-theory', 'product-design',
      'motion-ui', 'styles', 'architecture', 'lighting', 'typography', 'game-feel', 'ai-ux', 'dataviz',
    ],
  },
  {
    id: 'image',
    name: 'Image and film',
    hue: 312,
    domains: [
      'meshes-shaders', '3d-characters', '3d-animation', 'generative-art', 'physics-simulation-graphics',
      'cinematography-photography', 'e3-photography', 'e4-film-directing-editing', 'e5-screenwriting',
      'e6-vfx-compositing', 'e38-silver-printing', 'e39-photographic-processes',
      'e40-naturalistic-photography', 'e54-studio-field-photography',
    ],
  },
  {
    id: 'compute',
    name: 'Computing',
    hue: 198,
    domains: [
      'dev-tools', 'distributed-reliability', 'distributed-systems', 'performance',
      'gpu-ai-compute', 'agent-sandboxes', 'compilers-ml-compilers', 'zk-applied-crypto',
    ],
  },
  {
    id: 'intelligence',
    name: 'Machine intelligence',
    hue: 262,
    domains: [
      'representation-learning', 'mech-interp-llm', 'mech-interp-other', 'rsi', 'agent-skills',
      'rl-post-training', 'llm-agent-evals', 'automated-scientific-discovery',
      'e7-simulation-world-models', 'feeds-social',
    ],
  },
  {
    id: 'life',
    name: 'Life sciences',
    hue: 142,
    domains: [
      'drug-discovery', 'bioinformatics', 'biotech', 'neuroscience', 'consciousness',
      'synthetic-biology', 'clinical-trials', 'food-science',
    ],
  },
  {
    id: 'matter',
    name: 'Matter and energy',
    hue: 18,
    domains: [
      'aerospace', 'manufacturing', 'process-chemistry', 'chemical-engineering',
      'materials-science', 'semiconductor-fab', 'energy-batteries',
    ],
  },
  {
    id: 'math',
    name: 'Mathematics',
    hue: 222,
    domains: [
      'geometry', 'topology-tda', 'information-theory', 'probability-statistics', 'optimization',
      'linear-algebra-numerical', 'quantum-computing', 'statistical-mechanics-complex-systems',
      'category-type-theory', 'control-theory',
    ],
  },
  {
    id: 'craft',
    name: 'Arts and craft',
    hue: 42,
    domains: [
      'e1-painting', 'e2-drawing', 'e24-oil-painting-practice', 'e25-fresco-painting', 'e26-pen-drawing',
      'e29-woodblock-printing', 'e30-etching', 'e31-lithography', 'e32-potters-craft',
      'e34-underglaze-decoration', 'e35-wood-carving', 'e37-artists-techniques',
      'e41-writing-illuminating-lettering', 'e42-embroidery-tapestry', 'e43-batik-pattern-dyeing',
      'e44-batik-lessons', 'e45-jacquard-weaving', 'e46-cotton-weaving', 'e47-bookbinding-care',
      'e48-art-of-bookbinding', 'e49-practical-bookbinding', 'e50-art-in-needlework',
      'e51-wood-engraving', 'e53-elements-of-drawing', 'e55-perspective', 'e56-needlework-encyclopedia',
    ],
  },
  {
    id: 'music',
    name: 'Music and sound',
    hue: 278,
    domains: [
      'sound-audio-design', 'e10-djing', 'e11-genres-jazz-popular',
      'e8-music-theory-harmony', 'e9-orchestration-instruments',
    ],
  },
  {
    id: 'law',
    name: 'Law',
    hue: 8,
    domains: [
      'e12-litigation-trial-advocacy', 'e13-contracts-transactions', 'e14-legal-reasoning-research',
      'e15-tax-law-planning', 'e16-criminal-procedure', 'e19-legal-style', 'e20-appellate-advocacy',
      'e21-tax-procedure', 'e23-estate-gift-tax-planning',
    ],
  },
]

const FAMILY_BY_DOMAIN = new Map()
for (const family of FAMILIES) {
  for (const id of family.domains) FAMILY_BY_DOMAIN.set(id, family)
}

export function familyFor(domainId) {
  return FAMILY_BY_DOMAIN.get(domainId)
}
