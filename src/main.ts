import { Game } from './ui/game';
import './ui/style.css';

const game = new Game(document.querySelector('#app')!);
game.start();
if (import.meta.hot) import.meta.hot.dispose(() => game.dispose());
