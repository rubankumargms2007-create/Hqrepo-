import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { product, type Frame } from './collection'
import { CampaignImage, Gallery, Icon, Photo } from './ui'
import atelierImg from './assets/images/hq_lavender_atelier_1798318736429.jpg'

const chapters = [
  [
    '2024',
    'A salon of our own',
    'Helan opened Helan Queen Boutique with a singular focus: creating an unhurried women’s wardrobe defined by luminous fabrics, calm lavender-and-cream tones, and effortless drape.',
    'Early bolts of fluid satin, brushed wool, and unbleached cotton arrived at the travertine table to be pinned directly in natural morning light.',
  ],
  [
    '2025',
    'Refining the silhouette',
    'Partnering with master draper Maya and patternmaker Clara, the boutique shaped its signature proportions—high poised waists, sculpted sleeves, and fluid trousers crafted for real movement.',
    'Each coat and knit was tested together so every piece layers gracefully from daytime appointments through evening dinners.',
  ],
  [
    '2026',
    'Lavender Grace capsule',
    'Our Autumn Winter 2026 release unites 12 curated garments and accessories—balancing soft lilac wool, warm cream twill, cobalt ribbing, and liquid cocoa satin.',
    'Every item is designed to stay in rotation season after season with quiet confidence.',
  ],
]

const textiles = [
  [
    'Crisp woven nylon',
    'gust',
    'Chosen for its featherlight structure and luminous matte-satin surface, catching daylight inside every soft crease.',
    'In the Gust Sculpted Jacket, generous sleeves cinch cleanly at the cuff to frame the wrist effortlessly.',
  ],
  [
    'Heavy ribbed wool',
    'drop',
    'Soft combed wool spun tight and knitted in deep alternating ribs that hold shape without heaviness.',
    'Light brushes across every raised ridge while the recessed grooves create rich tonal depth.',
  ],
  [
    'Liquid bias satin',
    'bias',
    'Cut diagonally across the weave so the fabric responds naturally to curves and movement, gliding effortlessly with every stride.',
    'Along the Bias Satin Skirt, smooth drape extends cleanly to the ankle for understated elegance.',
  ],
]

const team = [
  [
    'Helan',
    'Founder & Creative Director',
    'Helan guides the boutique’s feminine aesthetic, uniting serene cream surfaces with soft lavender textures and confident tailoring.',
  ],
  [
    'Maya',
    'Lead Draper',
    'Maya sculpts every collar, sleeve, and bias hem directly on the form so each garment glides comfortably in motion.',
  ],
  [
    'Clara',
    'Textiles & Knitwear',
    'Clara curates silk satins, brushed wools, and crisp cotton twills, reviewing every swatch beside natural daylight.',
  ],
  [
    'Nadia',
    'Styling & Imagery',
    'Nadia directs lookbook styling and lighting, celebrating unhurried grace and soft reflective finishes.',
  ],
]

function PieceLink({ id }: { id: string }) {
  return (
    <Link className="arrow" to={'/product/' + id}>
      {product(id)!.name}
      <Icon name="upRight" />
    </Link>
  )
}

function DesignStudy() {
  return (
    <section className="making" id="process">
      <div className="chapter-label">
        <h2>House Craft</h2>
      </div>
      <div className="workbench">
        <figure>
          <Photo frame="cutting" sizes="(max-width:740px) 85vw, 44vw" />
          <Photo frame="sol" sizes="(max-width:740px) 38vw, 21vw" />
          <figcaption>Drafted paper block and sculpted collar finish</figcaption>
        </figure>
        <div>
          <article>
            <h3>Softness with structure</h3>
            <p>
              We balance fluid bias cuts with crisp shoulder lines and neat waistbands, offering
              garments that feel polished without ever feeling rigid.
            </p>
          </article>
          <article>
            <h3>Fitted for graceful movement</h3>
            <p>
              Every sleeve and pleated trouser is tested in stride—adding thoughtful ease where the
              body bends so silhouettes stay composed all day.
            </p>
          </article>
          <article>
            <h3>Daylight palette studies</h3>
            <p>
              Swatches are paired against cream plaster and open sky so our lavenders, ivories, and
              deeper hues retain depth in every light.
            </p>
          </article>
        </div>
      </div>
    </section>
  )
}

const diary = [
  [
    'picnic',
    'Saturday · 12:10',
    'Midday pause',
    'Quiet hours by sunlit water shape our seasonal color studies—soft reflections, cream stone, and light breeze.',
  ],
  [
    'cobalt',
    'Saturday · 16:45',
    'Proportion notes',
    'Pairing chunky ribbed sleeves beside fluid satin skirts lends effortless contrast to everyday dressing.',
  ],
] as const

function OffDuty() {
  return (
    <section className="diary wide" id="off-duty">
      <div className="diary-title">
        <h2>
          Boutique
          <br /> Journal
        </h2>
        <p>Notes and calm moments from inside the Helan Queen women’s studio.</p>
      </div>
      {diary.map(([frame, when, title, note]) => (
        <figure key={frame} className={'diary-' + frame}>
          <Photo
            frame={frame}
            sizes={
              frame === 'picnic' ? '(max-width:740px) 100vw, 57vw' : '(max-width:740px) 88vw, 43vw'
            }
          />
          <figcaption>
            <span>{when}</span>
            <div>
              <h3>{title}</h3>
              <p>{note}</p>
            </div>
          </figcaption>
        </figure>
      ))}
    </section>
  )
}

const testimonials = [
  [
    'Priya Nair',
    'twine',
    'The softness and drape of the Twine Fringed Scarf immediately stood out. It completes every cream coat I own.',
  ],
  [
    'Meera Krishnan',
    'bias',
    'Helan Queen gets fluidity right. The Bias Satin Skirt moves effortlessly and catches light beautifully.',
  ],
  [
    'Claire Bennett',
    'fold',
    'Graceful, minimal, and thoughtfully made. My Fold Canvas Carryall has become my everyday essential.',
  ],
] as const

function Testimonials() {
  const [current, setCurrent] = useState(0)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const move = (step: number) =>
    setCurrent((i) => (i + step + testimonials.length) % testimonials.length)
  return (
    <section
      className="testimonials"
      id="testimonials"
      aria-labelledby="notes-title"
      aria-roledescription="carousel"
      onKeyDown={(event) => {
        if (!(event.target instanceof HTMLButtonElement)) return
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault()
          move(event.key === 'ArrowRight' ? 1 : -1)
        }
      }}
    >
      <div className="notes-heading">
        <h2 id="notes-title">Client Notes</h2>
        <div className="notes-nav">
          <button aria-label="Previous testimonial" onClick={() => move(-1)}>
            <Icon name="left" />
          </button>
          <span>
            0{current + 1} / 0{testimonials.length}
          </span>
          <button aria-label="Next testimonial" onClick={() => move(1)}>
            <Icon name="right" />
          </button>
        </div>
      </div>
      <div
        className="notes-spread"
        aria-live="polite"
        aria-atomic="true"
        onTouchStart={({ touches }) => {
          const { clientX: x, clientY: y } = touches[0]
          touch.current = touches.length === 1 ? { x, y } : null
        }}
        onTouchEnd={({ changedTouches }) => {
          if (!touch.current) return
          const dx = changedTouches[0].clientX - touch.current.x
          const dy = changedTouches[0].clientY - touch.current.y
          touch.current = null
          if (Math.abs(dx) > Math.max(50, Math.abs(dy))) move(dx < 0 ? 1 : -1)
        }}
      >
        {testimonials.map(([name, id, quote], index) => (
          <figure key={id} aria-hidden={index !== current}>
            <blockquote>“{quote}”</blockquote>
            <figcaption>
              <span>{name}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}

export function About() {
  return (
    <div className="about">
      <h1>Our Boutique</h1>
      <nav className="contents" aria-label="About sections">
        <a href="#history">Heritage</a>
        <a href="#process">House craft</a>
        <a href="#materials">Textiles</a>
        <a href="#team">Atelier team</a>
        <a href="#off-duty">Journal</a>
        <a href="#testimonials">Client notes</a>
      </nav>
      <div className="about-lead">
        <Gallery
          label="Atelier snapshots"
          slides={(['fit', 'lean', 'stride'] as Frame[]).map((f) => (
            <Photo key={f} frame={f} sizes="(max-width:740px) 100vw, 50vw" eager />
          ))}
        />
        <article>
          <h2>Helan Queen Boutique is crafted exclusively for women.</h2>
          <p>
            Every silhouette brings together luminous satin, soft ribbed wool, and crisp cotton
            twill—curated in a calm salon palette of lavender and warm cream.
          </p>
          <p>
            Our Autumn Winter 2026 collection, Lavender Grace, offers 12 harmonious garments and
            accessories designed for quiet poise from morning through evening.
          </p>
        </article>
      </div>
      <section className="history" id="history">
        <p className="pull">
          Modern femininity begins with luminous cloth, serene color, and graceful cut.
        </p>
        <div className="chapter-columns">
          {chapters.map(([year, title, copy, ending]) => (
            <article key={year}>
              <time dateTime={year}>{year}</time>
              <h3>{title}</h3>
              <p>{copy}</p>
              <p>{ending}</p>
            </article>
          ))}
        </div>
      </section>
      <DesignStudy />
      <section className="materials wide" id="materials">
        <div className="chapter-label">
          <h2>Textile Studies</h2>
        </div>
        <CampaignImage
          src={atelierImg}
          alt="Helan Queen Boutique travertine table draped with luminous lavender silk satin, ivory cashmere, and sheer lilac organza"
          className="materials-hero"
        />
        <div className="cloth-notes">
          {textiles.map(([name, id, process, design]) => (
            <article id={'study-' + id} key={id}>
              <h3>{name}</h3>
              <p>{process}</p>
              <div>
                <p>{design}</p>
                <PieceLink id={id} />
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="team" id="team">
        <div className="chapter-label">
          <h2>The Atelier</h2>
        </div>
        <figure>
          <Photo frame="atelier" sizes="100vw" />
        </figure>
        <div className="team-columns">
          {team.map(([name, role, bio]) => (
            <article key={name}>
              <h3>{name}</h3>
              <span>{role}</span>
              <p>{bio}</p>
            </article>
          ))}
        </div>
      </section>
      <OffDuty />
      <Testimonials />
    </div>
  )
}
