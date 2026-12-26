import { Link } from 'react-router-dom'
import { money, product, selectPieces } from './collection'
import { CampaignImage, Grid, Heading, Icon, Photo, Wordmark } from './ui'
import heroRtwImg from './assets/images/hq_lavender_hero_rtw_1798318734475.jpg'
import heroAccImg from './assets/images/hq_lavender_hero_acc_1798318733876.jpg'
import campaignImg from './assets/images/hq_lavender_campaign_1798318735570.jpg'
import atelierImg from './assets/images/hq_lavender_atelier_1798318736429.jpg'

export function Home() {
  return (
    <>
      <section className="cover">
        <h1>
          <Wordmark />
        </h1>
        <p className="cover-intro">
          <span>An exclusive women’s boutique dedicated to luminous satin, sculpted outerwear, </span>
          <span>and serene silhouettes—curated across 12 signature pieces for Autumn Winter ’26.</span>
        </p>
        <div className="pair">
          <Link to="/shop/clothing" className="portrait" aria-label="Shop Clothing">
            <CampaignImage
              src={heroRtwImg}
              alt="Woman in a soft lavender tailored wool coat draped over a cream silk slip dress inside a limestone gallery"
              eager
            />
            <div className="category">
              Clothing
              <Icon name="upRight" stroke={1.9} />
            </div>
          </Link>
          <Link to="/shop/accessories" className="portrait" aria-label="Shop Accessories">
            <CampaignImage
              src={heroAccImg}
              alt="Woman in an ivory ribbed cashmere sweater holding a structured cream leather bag beside a soft lavender wall"
              eager
            />
            <div className="category">
              Accessories
              <Icon name="upRight" stroke={1.9} />
            </div>
          </Link>
        </div>
        <div className="caption row">
          <span>Lavender Grace · Women’s Collection</span>
          <Link to="/lookbook" className="arrow">
            View lookbook <Icon name="upRight" />
          </Link>
        </div>
      </section>

      <section className="selection">
        <Heading title="New Arrivals" to="/shop">
          View all
        </Heading>
        <Grid
          items={selectPieces(['gust', 'drop', 'bias', 'stone', 'pleat', 'sash', 'lark', 'twine'])}
        />
      </section>

      <section className="poster wide">
        <div className="poster-type">
          <span>Lavender</span>
          <span>Grace</span>
          <p className="poster-copy">
            Softly tailored outerwear, fluid cream trousers, and lustrous satin curated exclusively
            for women.
          </p>
          <Link className="arrow" to="/lookbook">
            Explore the lookbook <Icon name="upRight" />
          </Link>
        </div>
        <Link className="film" to="/lookbook" aria-label="Lavender Grace lookbook">
          <CampaignImage
            src={campaignImg}
            alt="Two women in a dusty lavender tailored coat and ivory satin blouse inside the sunlit Helan Queen Boutique salon"
          />
        </Link>
      </section>

      <Picks />

      <section className="accessories">
        <Link className="film" to="/shop/accessories" aria-label="Shop Accessories">
          <CampaignImage
            src={heroAccImg}
            alt="Woman wearing luminous silver hoops and carrying a structured cream shoulder bag"
          />
        </Link>
        <div>
          <h2>Finishing Touches</h2>
          <p>
            Sculptural silver hoops, acetate sunglasses, brushed wool scarves, and supple bags—five
            essential accessories designed to elevate every look.
          </p>
          <Link className="arrow" to="/shop/accessories">
            Shop accessories <Icon name="upRight" />
          </Link>
        </div>
      </section>
      <Grid items={selectPieces(['arc', 'flare', 'loop', 'fold'])} />

      <StudioIntro />
    </>
  )
}

export function Lookbook() {
  return (
    <div className="book">
      <div className="row">
        <h1>Lavender Grace</h1>
        <p>
          Women’s Editorial
          <br />
          Autumn Winter ’26
        </p>
      </div>
      <CampaignImage
        src={campaignImg}
        alt="Two women dressed in dusty lavender wool and luminous ivory silk inside Helan Queen Boutique"
        eager
        className="book-hero"
      />
      <div className="spreads">
        <div className="triptych" id="look-1">
          <Photo frame="breeze" sizes="33vw" />
          <Photo frame="arcade" sizes="33vw" />
          <Photo frame="stride" sizes="33vw" />
        </div>

        <div className="noon" id="look-2">
          <div className="noon-copy">
            <p className="book-display">Effortless poise shaped in silk, wool, and soft light.</p>
            <figure>
              <CampaignImage
                src={heroAccImg}
                alt="Structured cream shoulder bag and luminous silver earrings"
              />
              <figcaption>Sculpted ivory leather balanced with polished silver.</figcaption>
            </figure>
          </div>
          <CampaignImage
            src={heroRtwImg}
            alt="Soft lavender wool coat layered over a luminous cream silk slip dress"
          />
        </div>

        <div className="grass" id="look-3">
          <Photo frame="meadow" sizes="(max-width: 600px) 96vw, 65vw" />
          <Photo frame="ribbing" sizes="(max-width: 600px) 42vw, 33vw" />
          <p className="book-note">
            Deep cobalt wool ribbing set against fluid cocoa satin and unbleached cream canvas.
          </p>
        </div>

        <div className="return" id="look-4">
          <p className="book-display">Softened proportions built to stay in rotation.</p>
          <Photo frame="gusts" sizes="(max-width: 600px) 62vw, 42vw" />
        </div>

        <Photo frame="ridgeline" sizes="100vw" />
      </div>
      <Link className="closing-link row" to="/shop">
        Shop the women’s collection
        <Icon name="upRight" />
      </Link>
    </div>
  )
}

const picks = [
  [
    'drop',
    'Defined vertical ribbing gives the sleeve poised structure while keeping the silhouette soft and effortless.',
  ],
  [
    'bias',
    'Cut smoothly on the bias from luminous satin that skims gracefully and catches soft daylight as you walk.',
  ],
  [
    'stone',
    'Generous lapels frame a clean elongated line. Wear it buttoned high against cool air or draped open over silk.',
  ],
  [
    'pleat',
    'Fluid cream cotton twill tailored with crisp twin pleats for an airy, lengthened stride from desk to evening.',
  ],
]

function Picks() {
  return (
    <section className="picks" aria-label="Curated highlights">
      <div className="pick-title row">
        <h2>Boutique Edits</h2>
      </div>
      <div className="pick-grid">
        {picks.map(([slug, reason]) => {
          const item = product(slug)!
          return (
            <Link key={slug} className="pick-box" to={'/product/' + slug}>
              <div className="pick-media">
                <Photo frame={item.frame} sizes="(max-width:560px) 100vw, (max-width:1000px) 50vw, 25vw" />
              </div>
              <div className="pick-body">
                <strong>{item.name}</strong>
                <p>{reason}</p>
                <span className="arrow">
                  Shop for <span className="price">{money(item.price)}</span> <Icon name="upRight" />
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

function StudioIntro() {
  return (
    <section className="studio-intro wide">
      <div>
        <h2>
          Inside our
          <br />
          women’s salon.
        </h2>
        <p>
          Every Helan Queen Boutique piece begins with tactile cloth study—draping lavender silk,
          ivory cashmere, and crisp cotton twill in natural daylight before cutting a single seam.
        </p>
        <Link className="arrow" to="/about">
          Read our story <Icon name="upRight" />
        </Link>
      </div>
      <Link className="film" to="/about#materials" aria-label="Explore our textiles">
        <CampaignImage
          src={atelierImg}
          alt="Glossy travertine display table inside Helan Queen Boutique draped with lavender silk satin, ivory cashmere, and sheer lilac organza"
        />
      </Link>
    </section>
  )
}
