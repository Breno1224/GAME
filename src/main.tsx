import { render } from 'preact';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/chakra-petch/latin-500.css';
import '@fontsource/chakra-petch/latin-600.css';
import './ui/style.css';
import { App } from './ui/app';
import { game } from './game/game';

if (import.meta.env.DEV || location.hash === '#teste') (window as unknown as { game: typeof game }).game = game; // usado pelos testes de navegador
render(<App />, document.getElementById('app')!);
