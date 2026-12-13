// Punto de entrada: carga el editor de niveles (?editor) o el juego.
// Así el editor no pesa en la descarga del juego y viceversa.
import './style.css';
import './ui/theme.css';

if (new URLSearchParams(location.search).has('editor')) {
  import('./editor/editor.js').then(m => m.startEditor());
} else {
  import('./main.js');
}
