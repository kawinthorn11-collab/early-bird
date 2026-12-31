import MemoryDeck from './MemoryDeck';
import {cardAudio,cardRange,cardWord,cardDefinition} from './wordAudio';

// The full library brings its own book and film recordings. The saved restaurant
// deck imports only the small scene catalogue and uses the same scheduling UI.
const library={cardAudio,cardRange,cardWord,cardDefinition};
export default function MemoryPage(){
  return <MemoryDeck source={library}/>;
}
