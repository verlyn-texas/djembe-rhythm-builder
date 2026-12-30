import { useState, useSyncExternalStore } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import type { Item, Time } from '../model/types';
import { opfsStore } from '../storage/opfs';
import { EditorPage } from './Editor';
import { RhythmList } from './RhythmList';

const store = opfsStore();

export interface Clipboard {
  time: Time;
  items: Item[];
}

function subscribeToHash(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function App() {
  const hash = useSyncExternalStore(subscribeToHash, () => location.hash);
  const openId = /^#\/rhythm\/([\w-]+)$/.exec(hash)?.[1];
  const [createdId, setCreatedId] = useState<string>();
  const [clipboard, setClipboard] = useState<Clipboard | null>(null);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (openId) {
    return (
      <EditorPage
        key={openId}
        id={openId}
        store={store}
        startInEdit={openId === createdId}
        clipboard={clipboard}
        onCopy={setClipboard}
        onClose={() => (location.hash = '')}
      />
    );
  }
  return (
    <>
      {needRefresh && (
        <div className="banner" role="status">
          <span>A new version of the app is ready.</span>
          <button onClick={() => void updateServiceWorker(true)}>Update</button>
        </div>
      )}
      <RhythmList
        store={store}
        onOpen={(id, created) => {
          if (created) setCreatedId(id);
          location.hash = `#/rhythm/${id}`;
        }}
      />
    </>
  );
}
