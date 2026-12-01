import { Input, Button, Spin, Modal } from '@/components/compat';
import React, { useEffect, useState } from 'react';
import Scrollbars from 'react-custom-scrollbars';
import type { ResArtwork } from 'shared';
import { ImageType } from 'shared';
import DragAndDropFile from '../../upload/DragAndDropFile';
import { CONFIG } from '../../../constants';
import { useDebounce } from '../../../hooks/useDebounce';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

const styleSelect = {
  backgroundColor: CONFIG.PRIMARY_BACKGROUND_COLOR,
  border: `2px solid ${CONFIG.PRIMARY_COLOR}`,
};

export default function SelectArtworkModal({
  isOpen,
  onClose,
  onSelectArtwork,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSelectArtwork: (type: string, data: ResArtwork) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [designData, setDesignData] = useState<ResArtwork[]>([]);
  const [selectedArtwork, setSelectedArtwork] = useState<ResArtwork | undefined>();
  const [keyword, setKeyword] = useState('');

  const debouncedValue = useDebounce(keyword, 500);

  useEffect(() => {
    fetchAllArtworks(debouncedValue);
  }, [debouncedValue]);

  const fetchAllArtworks = async (keyword?: string) => {
    const query = `?page=1&limit=100${keyword ? `&search=${keyword}` : ''}`;
    setLoading(true);
    try {
      const resp = await RepositoryRemote.artworks.getArtworks(query);
      setDesignData(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleChangeSearch = (event: React.ChangeEvent<HTMLInputElement>) => {
    setKeyword(event.target.value);
  };

  return (
    <Modal title="Select Artwork" open={isOpen} footer={null} onCancel={onClose} width={960}>
      <DragAndDropFile uploadType={ImageType.Artwork} onFinish={() => fetchAllArtworks()} />
      <Input.Search placeholder="Search..." value={keyword} onChange={handleChangeSearch} className="w-[300px] my-2 " />
      <div className="">
        <Scrollbars style={{ height: '500px', overflowY: 'hidden', background: '#f5f5f5' }}>
          <Spin spinning={loading}>
            <div className="p-6">
              <div className="flex justify-start flex-wrap min-h-[200px] bg-transparent ] -mx-2">
                {designData && designData.length
                  ? designData.map((item: any) => {
                      return (
                        <div
                          key={item._id}
                          className="w-[25%] mb-4 px-2"
                          onClick={() => setSelectedArtwork(item)}
                          style={selectedArtwork?._id === item._id ? styleSelect : { border: '2px solid transparent' }}
                        >
                          <div className="flex flex-col gap-2 items-center bg-white rounded-lg overflow-hidden shadow-lg hover:shadow-md hover:shadow-orange-400 duration-300 cursor-pointer">
                            <img src={item.thumbUrl} alt={item.fileName} className="w-auto h-[100px] object-contain" />
                            <p className="font-semibold line-clamp-1 px-3 mb-2">{item.fileName}</p>
                          </div>
                        </div>
                      );
                    })
                  : null}
              </div>
            </div>
          </Spin>
        </Scrollbars>
      </div>

      <div className="flex gap-2 justify-end mt-2">
        <Button
          type="primary"
          onClick={() => onSelectArtwork('front', selectedArtwork as ResArtwork)}
          disabled={!selectedArtwork}
        >
          Apply front artwork
        </Button>
        <Button
          type="primary"
          onClick={() => onSelectArtwork('back', selectedArtwork as ResArtwork)}
          disabled={!selectedArtwork}
        >
          Apply back artwork
        </Button>
      </div>
    </Modal>
  );
}
