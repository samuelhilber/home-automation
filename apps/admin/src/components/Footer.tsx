import { LINK_TEXT, linkDot, type LinkState } from '../connection'
import './Footer.css'

export default function Footer({ link }: { link: LinkState }) {
  return (
    <footer className="footer">
      <span className="live">
        <i className={linkDot(link)} />
        {LINK_TEXT[link]}
      </span>
      <span>Morgenbildschirm · Mit Ruhe in den Tag_</span>
    </footer>
  )
}
