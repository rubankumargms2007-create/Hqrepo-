export const photos = {
  fit: [1122, 1402, 'A studio fitting adjusting a structured windbreaker sleeve with pins'],
  picnic: [1536, 1024, 'Two women sharing a calm midday pause beside sunlit water'],
  cobalt: [1122, 1402, 'A cobalt ribbed knit, ivory tote, and flowing satin skirt under a clear sky'],
  ash: [1122, 1402, 'A bright marigold scarf trails behind a full-length charcoal wool coat'],
  cutting: [1122, 1402, 'Tailor shears, pattern paper, and a draped sleeve spread across the worktable'],
  swatches: [1536, 1024, 'Sunlit fabric swatches of ribbed wool, satin, and crinkled nylon'],
  atelier: [
    1774,
    887,
    'An editorial portrait of the Helan Queen Boutique studio team gathered at the cutting table',
  ],
  sol: [1254, 1254, 'A gentle breeze lifts a sculpted vermilion jacket collar against the sky'],
  breeze: [1122, 1402, 'Windblown hair and a gleaming silver hoop earring above a high collar'],
  arcade: [1122, 1402, 'A curved leather shoulder bag resting against textured vermilion nylon'],
  stride: [1122, 1402, 'Fluid cream pleated trousers sweeping past tall grass in motion'],
  meadow: [
    1536,
    1024,
    'A woman resting on sunlit grass wearing a cobalt knit and flowing cocoa satin skirt',
  ],
  ribbing: [1122, 1402, 'Close-up detail of heavy ribbed knitwear beside pooled cocoa satin'],
  gusts: [1122, 1402, 'A woman in a charcoal wool coat smiling as a marigold scarf moves in the wind'],
  ridgeline: [1774, 887, 'Two silhouettes in tailored outerwear strolling beneath an open sky'],
  lean: [1122, 1402, 'A curved red leather bag held snugly beneath a billowing jacket'],
  still: [1536, 1024, 'Dark acetate sunglasses catching diffused sunlight atop textured nylon'],
} as const
export type Frame = keyof typeof photos

export type Category = 'Clothing' | 'Accessories'

export type Product = {
  id: string
  name: string
  category: Category
  color: string
  price: number
  description: string
  detail: string
  sizes: string[]
  frame: Frame
  tags: string
}

const clothing = ['XS', 'S', 'M', 'L', 'XL']
const accessory = ['One size']

export const pieces: Product[] = [
  {
    id: 'gust',
    tags: 'red jacket jackets outerwear shell coat clothing',
    name: 'Gust Sculpted Jacket',
    category: 'Clothing',
    color: 'Vermilion',
    price: 245,
    description:
      'Generous sleeves taper softly into snug cuffs. Wear the high funnel collar zipped up or folded wide and open.',
    detail:
      'Textured crinkled nylon featuring a tonal zip and two slant pockets. Relaxed fit with an elasticized hip hem.',
    sizes: clothing,
    frame: 'sol',
  },
  {
    id: 'arc',
    tags: 'purse bags handbag shoulder leather accessory',
    name: 'Arc Shoulder Bag',
    category: 'Accessories',
    color: 'Chili red',
    price: 285,
    description:
      'A supple half-moon silhouette crafted to nestle neatly under the arm, suspended from one sleek strap.',
    detail:
      'Smooth leather construction with a top zipper and buckled strap. Measures 31 cm by 22 cm, excluding strap.',
    sizes: accessory,
    frame: 'lean',
  },
  {
    id: 'pleat',
    tags: 'cream white ivory pants trousers bottoms clothing',
    name: 'Sweep Pleated Trousers',
    category: 'Clothing',
    color: 'Chalk cream',
    price: 195,
    description:
      'Twin front pleats release gracefully in stride, sending an expansive wide leg straight down from a poised waist.',
    detail:
      'Lightweight cotton twill with slant pockets and belt loops. High-waisted and tailored full length.',
    sizes: clothing,
    frame: 'stride',
  },
  {
    id: 'loop',
    tags: 'hoops jewellery jewelry silver earrings accessory',
    name: 'Loop Sculpted Earrings',
    category: 'Accessories',
    color: 'Silver',
    price: 135,
    description:
      'Plump luminous hoops that taper cleanly to the post, catching soft light with every turn.',
    detail:
      'Mirror-polished silver-tone brass with lightweight hollow form and hinged clasps. 35 mm pair.',
    sizes: accessory,
    frame: 'breeze',
  },
  {
    id: 'drop',
    name: 'Drop Shoulder Knit',
    category: 'Clothing',
    color: 'Cobalt',
    price: 295,
    description:
      'Defined vertical ribbing runs down each sleeve into a fitted wrist; softly gather the cuffs to frame the forearm.',
    detail:
      'Dense ribbed wool knit featuring a soft crew neckline, lowered shoulders, and wide hem rib.',
    tags: 'blue sweater jumper knitwear pullover top clothing',
    frame: 'cobalt',
    sizes: clothing,
  },
  {
    id: 'stone',
    name: 'Stone Wool Overcoat',
    category: 'Clothing',
    color: 'Charcoal',
    price: 595,
    description:
      'Sweeping cleanly from shoulder to mid-calf, this double-breasted silhouette buttons high against cool air or drapes open.',
    detail:
      'Double-breasted wool blend finished with wide lapels and twin flap pockets. Effortless tailored shape.',
    tags: 'grey gray coat outerwear jackets clothing',
    frame: 'ash',
    sizes: clothing,
  },
  {
    id: 'fold',
    name: 'Fold Canvas Carryall',
    category: 'Accessories',
    color: 'Natural cream',
    price: 160,
    description:
      'An unstructured tote that molds gently to your silhouette, finished with a wide coat-friendly shoulder strap.',
    detail:
      'Unbleached cotton canvas with one broad shoulder strap. Measures 43 cm by 33 cm.',
    tags: 'cream white ivory bags tote handbag purse accessory',
    frame: 'cobalt',
    sizes: accessory,
  },
  {
    id: 'sash',
    name: 'Sash Ribbed Top',
    category: 'Clothing',
    color: 'Ivory',
    price: 125,
    description:
      'A gentle rolled collar meets cleanly bound armholes—styled tucked into high-waisted denim or fluid skirts.',
    detail: 'Fine ribbed wool knit, tailored sleeveless with a soft turnover neck.',
    tags: 'cream white knitwear tank sweater tops clothing',
    frame: 'ash',
    sizes: clothing,
  },
  {
    id: 'bias',
    name: 'Bias Satin Skirt',
    category: 'Clothing',
    color: 'Cocoa',
    price: 235,
    description:
      'Fitted smoothly at the waist before cascading down in liquid satin that moves effortlessly with every step.',
    detail: 'Bias-cut viscose satin falling gracefully to the ankle with a gently flared sweep.',
    tags: 'brown chocolate maxi skirt satin bottoms clothing',
    frame: 'meadow',
    sizes: clothing,
  },
  {
    id: 'lark',
    name: 'Lark Straight Jeans',
    category: 'Clothing',
    color: 'Washed blue',
    price: 220,
    description:
      'Sun-softened through the leg with deeper indigo tucked along the seams, anchored by a flattering high rise.',
    detail:
      'Washed cotton denim with five-pocket styling, belt loops, and zip fly. Full leg length.',
    tags: 'light pants trousers denim bottoms clothing',
    frame: 'ash',
    sizes: clothing,
  },
  {
    id: 'flare',
    name: 'Flare Oval Sunglasses',
    category: 'Accessories',
    color: 'Tortoise',
    price: 175,
    description:
      'Sculpted oval rims dappled in amber and espresso, paired with warm-tinted lenses for soft glare protection.',
    detail: 'Mottled acetate silhouette with curved temples and brown tint. 144 mm width.',
    tags: 'shades brown glasses eyewear accessory',
    frame: 'still',
    sizes: accessory,
  },
  {
    id: 'twine',
    name: 'Twine Fringed Scarf',
    category: 'Accessories',
    color: 'Marigold',
    price: 120,
    description:
      'A plush swath of brushed wool tipped with soft fringe—looped twice or draped casually over structured outerwear.',
    detail: 'Soft knitted wool finished with twisted tassels. 195 cm by 30 cm.',
    tags: 'gold yellow mustard knitwear scarves accessory',
    frame: 'gusts',
    sizes: accessory,
  },
]

export const outfits = [
  ['gust', 'arc', 'pleat', 'loop'],
  ['drop', 'bias', 'fold', 'flare'],
  ['stone', 'sash', 'lark', 'twine'],
]

export const selectPieces = (ids: string[]) => ids.map((id) => product(id)!)
export const product = (id?: string) => pieces.find((p) => p.id === id)
export const money = (n: number) => '$' + n.toLocaleString('en-US')
export const categories = ['Shop all', 'Clothing', 'Accessories']
export const categoryPath = (category: string) =>
  category === 'Shop all' ? '/shop' : '/shop/' + category.toLowerCase()

export function searchPieces(query: string) {
  const terms = query
    .toLowerCase()
    .replaceAll(/['’]s\b/g, '')
    .trim()
    .split(/\s+/)
  return pieces.filter((p) => {
    const words = [p.name, p.category, p.color, p.tags, p.detail]
      .join(' ')
      .toLowerCase()
      .split(/[^a-z0-9-]+/)
    return terms.every((term) => words.some((word) => word.startsWith(term)))
  })
}
