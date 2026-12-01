import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Spin, Modal, Select, Pagination } from '@/components/compat';
import { toast } from 'sonner';
import type { TablePaginationConfig } from '@/components/compat';
import { Plus, Folder, FolderPlus, ArrowLeft } from '@/components/icons';

import { PAGE_SIZE_OPTIONS, toQueryString, type ResArtwork } from 'shared';
import { useSearchParams } from 'react-router-dom';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';
// import { getTablePagination } from '../../utils';

import BreadCrumb from '../../components/common/BreadCrumb';
import SectionTitle from '../../components/common/SectionTitle';
import DragAndDropFile from '../../components/upload/DragAndDropFile';
import ArtWorkGrid from '../../components/artworks/artworkGrid';
import ArtworkFilterForm from '../../components/artworks/ArtworkFilterForm';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.ARTWORKS,
    title: 'Artworks',
  },
];

const createFolderSchema = z.object({
  name: z.string().min(1, 'Please input your username!'),
  parentFolderId: z.string().optional(),
});

type CreateFolderValues = z.infer<typeof createFolderSchema>;

const Artworks: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [currentFolder, setCurrentFolder] = useState<string>('');
  const [showBackButton, setShowBackButton] = useState<boolean>(false);
  const [openModalUpload, setOpenModalUpload] = useState<boolean>(false);
  const [openModalCreateFolder, setOpenModalCreateFolder] = useState<boolean>(false);
  const [dataFolders, setDataFolders] = useState<any>([]);
  const [dataArtwork, setDataArtwork] = useState<ResArtwork[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [total, setTotal] = useState<number>(0);

  const pageNumber = searchParams.get('page') || '1';
  const pageSize = searchParams.get('limit') || '12';

  const createFolderForm = useForm<CreateFolderValues>({
    resolver: zodResolver(createFolderSchema),
    defaultValues: { name: '', parentFolderId: undefined },
  });

  const fetchAllArtworks = async (getArtworkQuery: string, getFolderQuery: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.artworks.getArtworkFolders(getArtworkQuery);
      setDataArtwork(resp?.data.data);
      setOpenModalUpload(false);
      setTotal(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }

    try {
      const resp = await RepositoryRemote.artworks.getFolders(getFolderQuery);

      setDataFolders(resp?.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const getQuery = () => {
    const params = {
      ...Object.fromEntries(searchParams),
      page: pageNumber.toString(),
      limit: pageSize.toString(),
    };

    return toQueryString({ ...params });
  };

  const handleDeleteArtwork = async (id: string) => {
    setLoading(true);
    try {
      await RepositoryRemote.artworks.deleteArtwork(id);
      toast.success('Delete artwork success!');
      fetchAllArtworks(`${searchParams}&folderId=${id}`, `?parentFolderId=${id}`);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleGetSearchKey = (data: any) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      ...data,
      page: '1',
      limit: pageSize.toString(),
    });
  };

  const handleChangeParentFolder = (value: string) => {
    console.log('change: ', value);
  };

  const handleCreateFolder = async (values: CreateFolderValues) => {
    setLoading(true);
    try {
      await RepositoryRemote.artworks.createFolders(values);
      toast.success('Create folder success!');
      setOpenModalCreateFolder(false);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleClickFolder = (id: string) => {
    setCurrentFolder(id);
    fetchAllArtworks(`${searchParams}&folderId=${id}`, `?parentFolderId=${id}`);
    setShowBackButton(true);
  };
  const handleFinishDragAndDropFile = () => {
    fetchAllArtworks(`${searchParams}&folderId=${currentFolder}`, `?parentFolderId=${currentFolder}`);
  };

  const handleBack = () => {
    fetchAllArtworks(getQuery(), '');
    setShowBackButton(false);
    setCurrentFolder('');
  };

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  useEffect(() => {
    if (currentFolder)
      fetchAllArtworks(`${searchParams}&folderId=${currentFolder}`, `?parentFolderId=${currentFolder}`);
    else fetchAllArtworks(getQuery(), '');
  }, [currentFolder, searchParams, pageSize, pageNumber]);

  console.log('currentFolder: ', currentFolder);

  return (
    <Spin spinning={loading}>
      <div className="py-5 px-10">
        <BreadCrumb itemsProps={breadCrumbItems} />

        <div className="flex flex-wrap items-center justify-between my-5">
          <SectionTitle title="Artworks" className="text-2xl" />
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => setOpenModalCreateFolder(true)}
              className="flex items-center gap-2"
              disabled={showBackButton}
            >
              <FolderPlus size={17} /> Create folder
            </Button>
            <Button type="primary" onClick={() => setOpenModalUpload(true)} className="flex items-center gap-2">
              <Plus size={17} /> Upload New
            </Button>
          </div>
        </div>

        <ArtworkFilterForm total={total} page="artworks" searchKey={handleGetSearchKey} />

        {showBackButton && (
          <span className="flex items-center gap-2 my-5 cursor-pointer" onClick={() => handleBack()}>
            <ArrowLeft size={17} />
            <span className="font-semibold">Back</span>
          </span>
        )}
        <div className="mt-5">
          <ul className="flex flex-wrap mb-5 -mx-2">
            {dataFolders?.map((folder: any) => (
              <li key={folder.id} className="px-2 w-1/6">
                <Button
                  className="w-full flex flex-wrap items-center gap-2 py-2 h-auto"
                  onClick={() => handleClickFolder(folder.id)}
                >
                  <Folder size={17} />
                  <span>{folder.name}</span>
                </Button>
              </li>
            ))}
          </ul>

          <ArtWorkGrid data={dataArtwork} dataFolder={dataFolders} deleteArtwork={handleDeleteArtwork} />

          <div className="text-right mt-[30px]">
            <Pagination
              defaultCurrent={parseInt(pageNumber)}
              total={total}
              pageSize={parseInt(pageSize)}
              onChange={(page, pageSize) => handleTableChange({ current: page, pageSize })}
              showSizeChanger
              pageSizeOptions={PAGE_SIZE_OPTIONS}
            />
          </div>
        </div>

        <Modal
          title="Upload new artwork"
          centered
          open={openModalUpload}
          onCancel={() => setOpenModalUpload(false)}
          footer={false}
        >
          <DragAndDropFile
            uploadType="Artwork"
            query={currentFolder ? `?folderId=${currentFolder}` : ''}
            onFinish={handleFinishDragAndDropFile}
          />
        </Modal>

        <Modal
          title="Create Folder"
          centered
          open={openModalCreateFolder}
          onCancel={() => setOpenModalCreateFolder(false)}
          footer={false}
        >
          <Form {...createFolderForm}>
            <form
              onSubmit={createFolderForm.handleSubmit(handleCreateFolder)}
              autoComplete="off"
              className="flex flex-col gap-5"
            >
              <FormField
                control={createFolderForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={createFolderForm.control}
                name="parentFolderId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Select Parent Folder</FormLabel>
                    <FormControl>
                      <Select
                        className="w-full"
                        value={field.value}
                        onChange={(value) => {
                          field.onChange(value);
                          handleChangeParentFolder(value);
                        }}
                        showSearch
                        filterOption={(input, option): boolean =>
                          option?.children?.toString().toLowerCase().includes(input.toLowerCase()) || false
                        }
                      >
                        {dataFolders.map((option: any) => (
                          <Select.Option key={option.id} value={option.id}>
                            {option.name}
                          </Select.Option>
                        ))}
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div>
                <Button type="primary" htmlType="submit">
                  Submit
                </Button>
              </div>
            </form>
          </Form>
        </Modal>
      </div>
    </Spin>
  );
};

export default Artworks;
