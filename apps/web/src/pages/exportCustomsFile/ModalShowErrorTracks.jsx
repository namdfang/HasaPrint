import { Button, Modal } from '@/components/compat';
import { toast } from 'sonner';
import React from 'react';

export default function ModalShowErrorTracks({ setErrorTracksData, errorTracksData }) {
  const copyToClipboard = () => {
    const content = errorTracksData.tracks.join('\n');
    const tempTextarea = document.createElement('textarea');
    tempTextarea.value = content;
    document.body.appendChild(tempTextarea);

    tempTextarea.select();
    tempTextarea.setSelectionRange(0, 99999);

    try {
      document.execCommand('copy');
      toast.success(`copied`);
    } catch (err) {
      toast.error(`${err} copy!`);
    }

    document.body.removeChild(tempTextarea);
    setErrorTracksData({ isOpenModal: false, tracks: [] });
  };

  return (
    <Modal
      // open="true"
      open={errorTracksData.isOpenModal}
      title="Error urls"
      footer={null}
      width={1000}
      onCancel={() => setErrorTracksData({ isOpenModal: false, tracks: [] })}
      zIndex={1001}
    >
      <textarea
        className="mb-3 max-h-[500px] overflow-y-scroll"
        value={errorTracksData.tracks.join('\n')}
        readOnly
        rows={errorTracksData.tracks.length}
        style={{ width: '100%' }}
      />
      <div className="flex justify-end">
        <Button type="primary" onClick={copyToClipboard} className="mx-auto">
          Copy and close
        </Button>
      </div>
    </Modal>
  );
}
