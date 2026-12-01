import type { PaginationProps } from '@/components/compat';
import { Button, Spin, Modal, Col, Input, Pagination, Row } from '@/components/compat';
import { toast } from 'sonner';
import React, { useEffect, useState } from 'react';
import { PAGE_SIZE_OPTIONS, type Product } from 'shared';
import Scrollbars from 'react-custom-scrollbars';
import CategoriesSelect from './CategoriesSelect';
import FullProductItem from './FullProductItem';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

export default function SelectProductModal({
  isOpen,
  onClose,
  onSelectProduct,
  product,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSelectProduct: (data: any, isAddProduct: boolean) => void;
  product?: any;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const [productList, setProductList] = useState<Product[]>(products || []);
  const [selectedProduct, setSelectedProduct] = useState<any>(product);
  const [categories, setCategories] = useState<any>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(30);
  const [totalProduct, setTotalProduct] = useState<number>(0);
  const [search, setSearch] = useState<string>('');

  const isAddProduct = product?.isDefault || false;

  useEffect(() => {
    fetchAllProducts();
  }, [selectedCategory, currentPage, pageSize, search]);

  useEffect(() => {
    setCurrentPage(1);
    setPageSize(30);
  }, [selectedCategory]);

  useEffect(() => {
    setProductList(products);
  }, [products]);

  const fetchAllProducts = async () => {
    const query =
      // eslint-disable-next-line no-useless-concat
      `?limit=${pageSize}&page=${currentPage}` +
      `${selectedCategory.length ? `&categoryId=${selectedCategory}` : ''}` +
      `${search.length ? `&search=${search}` : ''}`;
    setLoading(true);
    try {
      const resp = await RepositoryRemote.product.getAllProducts(query);
      setProducts(resp?.data.data);
      setTotalProduct(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const renderProductList = () => {
    return (
      <Row gutter={[16, 16]} className="flex py-5 transition-all duration-300" style={{ overflowX: 'hidden' }}>
        {productList.map((item) => {
          return (
            <Col span={4} key={item._id}>
              <FullProductItem
                product={item}
                setSelectedProduct={setSelectedProduct}
                selectedProduct={selectedProduct}
              />
            </Col>
          );
        })}
      </Row>
    );
  };

  const onChangePagination: PaginationProps['onChange'] = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  const onShowSizeChange: PaginationProps['onShowSizeChange'] = (current, pageSize) => {
    setPageSize(pageSize);
  };

  const onSelectCategory = (id: string) => {
    if (id === 'all') {
      setProductList(products);

      return;
    }
    const filteredProducts = products.filter((product) => product.category._id === id);
    setProductList(filteredProducts);
  };

  const handleSelectProduct = () => {
    if (selectedProduct?.isDefault) return toast.warning('Please select a product');
    if (selectedProduct) {
      onSelectProduct(selectedProduct, isAddProduct);
      onClose();
    }

    return null;
  };

  return (
    <Modal title="Select Product" open={isOpen} footer={null} onCancel={onClose} width="100%" style={{ top: 10 }}>
      <div className="flex justify-between">
        <CategoriesSelect
          categories={categories}
          setCategories={setCategories}
          onSelect={onSelectCategory}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
        />
        <Button type="primary" onClick={handleSelectProduct}>
          {!isAddProduct ? 'Update' : 'Select'}
        </Button>
      </div>
      <div className="mt-4">
        <Input.Search
          placeholder="Search by name"
          defaultValue={search || ''}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-[400px]"
          style={{ marginBottom: '10px' }}
        />
      </div>
      <Scrollbars style={{ height: 'calc(100vh - 200px)', overflowY: 'hidden', background: '#f5f5f5' }}>
        <div className="bg-transparent px-2 rounded-md transition duration-300">
          <Spin spinning={loading}>
            <div className="min-h-[100px]">{productList && productList?.length ? renderProductList() : null}</div>
          </Spin>
        </div>
      </Scrollbars>
      <div className="mt-4 w-fit ml-auto">
        <Pagination
          current={currentPage}
          total={totalProduct}
          pageSize={pageSize}
          onShowSizeChange={onShowSizeChange}
          onChange={onChangePagination}
          showSizeChanger
          pageSizeOptions={PAGE_SIZE_OPTIONS}
        />
      </div>
    </Modal>
  );
}
