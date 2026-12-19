import { createElement } from 'react';
import { View } from 'react-native';
import { cardDocument, type CardContent } from '../anki/render';

/**
 * The browser version shows each card side in an iframe (deck pictures and audio stay in
 * Anki). Imported decks can carry scripts, so the frame is sandboxed without same-origin
 * access: a deck's script can run, but it can't reach Kaeru's database or storage.
 */
export function AnkiCardView({ content }: { content: CardContent }) {
  return (
    <View style={{ flex: 1 }}>
      {createElement('iframe', {
        srcDoc: cardDocument(content),
        sandbox: 'allow-scripts',
        style: { border: 0, width: '100%', height: '100%', background: 'transparent' },
        title: 'Card',
      })}
    </View>
  );
}
