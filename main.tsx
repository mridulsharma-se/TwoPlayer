import { createRoot, hydrateRoot } from 'react-dom/client'
import '@fontsource-variable/fredoka'
import '@fontsource-variable/nunito'
import './play/style.css'
import App from './play/App'
import { ids } from './play/catalog'
import { gamePath } from './play/discover'

const root = document.getElementById('root')!
const game = ids.find((g) => gamePath(g) === location.pathname)
const app = <App game={game} />
// Invitation fragments are private and are never part of the generated HTML.
if (root.hasChildNodes() && !location.hash.startsWith('#invite=')) hydrateRoot(root, app)
else createRoot(root).render(app)
