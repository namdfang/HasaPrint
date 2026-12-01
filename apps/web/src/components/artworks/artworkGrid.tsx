import React, { useRef, useState } from 'react';
import { Button, Modal, Checkbox, Carousel, Input, Select } from '@/components/compat';
import { ImagePeek } from '@/components/ui/ImagePeek';
import { toast } from 'sonner';
import type { CheckboxValueType } from '@/components/compat';
import type { GetProp } from '@/components/compat';
import { CircleX } from '@/components/icons';
import * as XLSX from 'xlsx';

import { RoleType, type ChangeParentFolderDto, type ResArtwork } from 'shared';
import { useAuthStore } from '../../store/authStore';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

interface ArtWorkGridProps {
  data: ResArtwork[];
  dataFolder: any[];
  deleteArtwork: (data: any) => void;
  ArtworkSelected?: (data: any) => void;
}

const ArtWorkGrid = ({ data, dataFolder, deleteArtwork, ArtworkSelected }: ArtWorkGridProps) => {
  const ref = useRef<any>(null);
  const [isRename, setIsRename] = useState(false);
  const [openModalMoveTo, setOpenModalMoveTo] = useState(false);
  const [isChangeParentFolder, setIsChangeParentFolder] = useState(false);
  const [openArtworkPreview, setOpenArtworkPreview] = useState(false);
  const [folderSelected, setFolderSelected] = useState('');
  const [dataChecked, setDataChecked] = useState<any>([]);
  const [artworks, setArtWorks] = useState<any>(data);
  const { profile } = useAuthStore();
  // console.log('data: ', data);
  const onChange: GetProp<typeof Checkbox.Group, 'onChange'> = (checkedValues: CheckboxValueType[]) => {
    setDataChecked(checkedValues);
    if (ArtworkSelected) ArtworkSelected(checkedValues);
  };

  const handleRename = (e: any) => {
    console.log('e', e.target.value);
  };

  const handleDownloadArtwork = async (artwork: ResArtwork) => {
    console.log('download: ', artwork);
  };

  const handleDeleteArtwork = () => {
    deleteArtwork(dataChecked);
  };

  const handleExport = () => {
    const dataCheckFull = dataChecked.map((itemCheck: any) => {
      return data.find((item) => item._id === itemCheck);
    });
    const dataExport = dataCheckFull.map((data: any) => ({
      Id: data.id,
      'File Name': data.fileName,
      'Preview URL': data.previewUrl,
      'Thumbnail Url': data.thumbUrl,
      Status: data.status,
      'Created At': data.createdAt,
      'Updated At': data.updatedAt,
    }));
    const worksheet = XLSX.utils.json_to_sheet(dataExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
    XLSX.writeFile(workbook, `Artwork-${Date.now()}.xlsx`);
  };

  const handleMoveTo = async () => {
    const dataSubmit: ChangeParentFolderDto = {
      folderId: folderSelected,
      imageIds: dataChecked,
    };

    try {
      await RepositoryRemote.artworks.changeFolderImage(dataSubmit);
      toast.success(`Move to folder success`);
      setOpenModalMoveTo(false);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleChangeParentFolder = (value: string) => {
    setFolderSelected(value);
  };

  const handleOpenArtworkPreview = (index: number) => {
    const artworksData = [...data];
    if (index === 0) {
      setArtWorks(artworksData);
    } else {
      setArtWorks([...artworksData.slice(index), ...artworksData.slice(0, index)]);
    }
    setOpenArtworkPreview(true);
  };

  return (
    <div>
      {dataChecked.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-5">
          <p className="flex flex-wrap items-center gap-3 hover:text-primary-500">
            <CircleX /> <span className="font-semibold">{dataChecked.length} items selected</span>{' '}
          </p>
          <Button className="px-8" onClick={() => setOpenModalMoveTo(true)}>
            Move to
          </Button>
          <Button className="px-8" onClick={() => handleDeleteArtwork()}>
            Delete it
          </Button>
          <Button className="px-8" onClick={() => handleExport()}>
            Export
          </Button>
        </div>
      )}

      <Checkbox.Group
        onChange={onChange}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 2xl:grid-cols-6 gap-5 w-full mt-6"
      >
        {data?.map((artwork: ResArtwork, index: number) => (
          <div key={artwork._id}>
            <div>
              <div className="relative cursor-pointer pb-[100%] border border-solid border-[#dfe1e6]">
                <Checkbox value={artwork._id} className="absolute top-3 left-3 z-10 w-[30px]" />
                <img
                  src={artwork.thumbUrl}
                  alt={artwork.fileName}
                  onClick={() => handleOpenArtworkPreview(index)}
                  className="absolute top-0 left-0 w-full h-full object-contain bg-transparent-image"
                />
              </div>

              <h3 className="mt-2 font-semibold text-base break-words">
                {artwork.fileName}
                {[RoleType.Admin, RoleType.SuperAdmin, RoleType.SellerManager].includes(profile?.role?.name) && (
                  <div className="leading-[18px] text-[#6d6d6f]">{artwork?.user?.email}</div>
                )}
              </h3>
            </div>
          </div>
        ))}
      </Checkbox.Group>

      <Modal open={openArtworkPreview} onCancel={() => setOpenArtworkPreview(false)} footer={false} width={900}>
        <Carousel ref={ref} dots={false} arrows className="artwork-preview-carousel">
          {artworks?.map((artwork: ResArtwork) => (
            <div>
              <div className="flex flex-wrap gap-6">
                <div className="md:flex-1">
                  <ImagePeek
                    src={artwork.previewUrl}
                    alt={artwork.fileName}
                    className="w-1/2 bg-transparent-image"
                  />
                </div>
                <div className="md:flex-1 flex flex-col gap-3 pt-10">
                  {isRename ? (
                    <Input defaultValue={artwork.fileName} onChange={handleRename} />
                  ) : (
                    <h3>{artwork.fileName}</h3>
                  )}
                  {isRename ? (
                    <Button type="primary" onClick={() => setIsRename(false)}>
                      Save
                    </Button>
                  ) : (
                    <Button onClick={() => setIsRename(true)}>Rename</Button>
                  )}
                  <Button onClick={() => handleDownloadArtwork(artwork)}>Download Artwork</Button>
                  {isChangeParentFolder && (
                    <Select
                      showSearch
                      filterOption={(input, option): boolean =>
                        option?.children?.toString().toLowerCase().includes(input.toLowerCase()) || false
                      }
                      className="w-full"
                      dropdownStyle={{ maxHeight: 400, overflow: 'auto' }}
                      placeholder="Please select folder"
                      onChange={handleChangeParentFolder}
                    >
                      {dataFolder.map((option: any) => (
                        <Select.Option key={option.id} value={option.value}>
                          {option.name}
                        </Select.Option>
                      ))}
                    </Select>
                  )}
                  {isChangeParentFolder ? (
                    <Button type="primary" onClick={() => setIsChangeParentFolder(false)}>
                      Save
                    </Button>
                  ) : (
                    <Button onClick={() => setIsChangeParentFolder(true)}>Change Parent Folder</Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </Carousel>

        {/* <div className="absolute top-[105%] left-0 right-0 flex justify-center gap-2 overflow-hidden">
          {data.map((artwork: ResArtwork, index: number) => (
            <button
              type="button"
              key={artwork._id}
              onClick={() => goTo(index)}
              className={`max-w-[70px] flex-1 relative rounded border-2 border-solid overflow-hidden cursor-pointer ${currentDot === index ? 'border-[#f06022]' : 'border-[#e5e7eb]'}`}
            >
              <img src={artwork?.thumbUrl} alt={`${artwork.fileName}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div> */}
      </Modal>

      <Modal title="Move to" open={openModalMoveTo} onOk={handleMoveTo} onCancel={() => setOpenModalMoveTo(false)}>
        <label className="block mb-1">Choose folder move to:</label>
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.children?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          className="w-full"
          dropdownStyle={{ maxHeight: 400, overflow: 'auto' }}
          placeholder="Please select"
          onChange={handleChangeParentFolder}
        >
          {dataFolder.map((option: any) => (
            <Select.Option key={option.id} value={option.value}>
              {option.name}
            </Select.Option>
          ))}
        </Select>
      </Modal>
    </div>
  );
};

export default ArtWorkGrid;
