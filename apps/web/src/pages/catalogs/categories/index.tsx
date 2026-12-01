import React, { useEffect, useState } from 'react';
import { Spin, Button, Modal, Table, Dropdown, Divider } from '@/components/compat';
import { toast } from 'sonner';
import type { TableColumnsType, MenuProps, TablePaginationConfig } from '@/components/compat';
import { EllipsisVertical, Plus } from '@/components/icons';

import { PAGE_SIZE_DEFAULT, toQueryString, type Category } from 'shared';
import { useSearchParams } from 'react-router-dom';
import type { BreadCrumbItem } from '../../../types';
import { PATHS } from '../../../constants/paths';
import { formatDate, getTablePagination, handleAxiosError } from '../../../utils';

import SectionTitle from '../../../components/common/SectionTitle';
import BreadCrumb from '../../../components/common/BreadCrumb';
import FilterForm from '../../../components/common/FilterForm';
import CategoryCreateForm from '../../../components/categories/CategoryCreateForm';
import { RepositoryRemote } from '../../../services';

interface DataType {
  key: React.Key;
  name: string;
  parent: string;
  updatedAt: string;
}

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.CATALOG,
    title: 'Catalogs',
  },
  {
    path: PATHS.CATEGORY_MANAGER,
    title: 'Category Manager',
  },
];

const Categories: React.FC = () => {
  const [isModalOpenCreate, setIsModalOpenCreate] = useState<boolean>(false);
  const [isModalOpenEdit, setIsModalOpenEdit] = useState<boolean>(false);
  const [formEditDefault, setFormEditDefault] = useState<any>({});
  const [recordAction, setRecordAction] = useState<any>({});
  const [allCatagories, setAllCategories] = useState<Category[]>([]);
  const [allCatagoriesTotal, setAllCategoriesTotal] = useState<number>(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState<boolean>(false);

  const pageNumber = searchParams.get('page') || '1';
  const pageSize = searchParams.get('limit') || PAGE_SIZE_DEFAULT.toString();

  const getQuery = () => {
    const params = {
      ...Object.fromEntries(searchParams),
      page: pageNumber.toString(),
      limit: pageSize.toString(),
    };

    return toQueryString({ ...params });
  };

  const handleFetchGetCategory = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.catalog.getCategories(getQuery());
      setAllCategories(resp.data.data);
      setAllCategoriesTotal(resp.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleCreateCategory = async (data: any) => {
    setIsModalOpenCreate(false);
    setIsModalOpenEdit(false);
    setLoading(true);
    try {
      if (recordAction._id) {
        if (!data.parentId) delete data.parentId;
        await RepositoryRemote.catalog.editCategories(recordAction._id, data);
      } else {
        await RepositoryRemote.catalog.createCategories(data);
      }
      handleFetchGetCategory();
      setRecordAction({});
      toast.success('Success!');
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleDeleteCategory = async (id: string) => {
    setLoading(true);
    try {
      await RepositoryRemote.catalog.deleteCategories(id);
      toast.success('Delete category success!');
      handleFetchGetCategory();
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleDropdownAction = (key: string) => {
    // console.log('key: ', key, recordAction);
    if (key === 'edit') {
      setIsModalOpenEdit(true);
      setFormEditDefault(recordAction);
    } else {
      handleDeleteCategory(recordAction._id);
    }
  };

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  const handleGetSearchKey = (data: any) => {
    const query = { page: pageNumber, limit: pageSize, ...data };
    const result = new URLSearchParams(query).toString();
    setSearchParams(`?${result}`);
  };

  useEffect(() => {
    handleFetchGetCategory();
  }, [pageSize, pageNumber, searchParams]);

  const items: MenuProps['items'] = [
    {
      label: (
        <span onClick={() => handleDropdownAction('edit')} className="cursor-pointer">
          Edit Category
        </span>
      ),
      key: '0',
    },
    {
      label: (
        <span onClick={() => handleDropdownAction('delete')} className="cursor-pointer text-red-500">
          Delete
        </span>
      ),
      key: '1',
    },
  ];

  const columns: TableColumnsType<DataType> = [
    {
      title: 'Name',
      dataIndex: 'name',
      showSorterTooltip: { target: 'full-header' },
      sorter: (a: any, b: any) => a.name - b.name,
      sortDirections: ['descend'],
    },
    {
      title: 'Parent',
      dataIndex: 'parent',
      render: (text) => text?.name,
    },
    {
      title: 'Products',
      dataIndex: 'productCount',
      render: (text) => {
        return text === 0 ? <span className="text-red-500">0</span> : <span className="text-green-500">{text}</span>;
      },
    },
    {
      title: 'Updated',
      dataIndex: 'updatedAt',
      render: (date: string) => {
        return formatDate(date);
      },
    },
    {
      title: 'Action',
      dataIndex: '',
      align: 'center',
      render: (_, record: Category) => (
        <Dropdown menu={{ items }} trigger={['click']} placement="bottom">
          <span className="cursor-pointer">
            <EllipsisVertical size={17} onClick={() => setRecordAction(record)} />
          </span>
        </Dropdown>
      ),
    },
  ];

  return (
    <div className="px-10 py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="flex flex-wrap items-center justify-between my-6">
        <SectionTitle title="Category Manager" className="text-2xl mb-0" />
        <div className="flex flex-wrap gap-3">
          <Button type="primary" onClick={() => setIsModalOpenCreate(true)} className="flex items-center gap-2">
            <Plus size={17} /> New category
          </Button>
        </div>
      </div>
      <FilterForm total={allCatagoriesTotal} page="categories" searchKey={handleGetSearchKey} className="mb-5" />

      <Spin spinning={loading}>
        <Table
          columns={columns}
          dataSource={allCatagories}
          onChange={handleTableChange}
          pagination={getTablePagination(parseInt(pageNumber), parseInt(pageSize), allCatagoriesTotal)}
        />
      </Spin>

      {isModalOpenCreate && (
        <Modal
          title="Create Category"
          open={isModalOpenCreate}
          onCancel={() => setIsModalOpenCreate(false)}
          footer={false}
        >
          <Divider />
          <div className="mt-5">
            <CategoryCreateForm categoryForm={handleCreateCategory} dataFormDefault={undefined} />
          </div>
        </Modal>
      )}

      <Modal title="Edit Category" open={isModalOpenEdit} onCancel={() => setIsModalOpenEdit(false)} footer={false}>
        <CategoryCreateForm categoryForm={handleCreateCategory} dataFormDefault={formEditDefault} />
      </Modal>
    </div>
  );
};

export default Categories;
