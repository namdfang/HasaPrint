import React, { useEffect, useState } from 'react';
import { Button, Spin, Empty, Pagination } from '@/components/compat';
import { toast } from 'sonner';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, LayoutGrid, List } from '@/components/icons';

import { PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS, type Product } from 'shared';
import { PATHS } from '../../../constants/paths';
import { handleAxiosError } from '../../../utils';

import ProductManagerFilterForm from '../../../components/products/ProductManagerFilterForm';
import ProductItem from '../../../components/products/ProductItem';
import { RepositoryRemote } from '../../../services';
import { copyProductToClipboard } from '../../../utils/productClipboard';

const ProductManager: React.FC = () => {
  const getQuery = () => {
    const paramsInit = location.search.replace(/^\?/, '&');
    return `?${paramsInit.slice(1)}`;
  };

  const navigate = useNavigate();
  const location = useLocation();
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE_DEFAULT);
  const [searchParams, setSearchParams] = useSearchParams();
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [productTotal, setProductTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);

  const fetchGetAllProduct = async (query: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.catalog.getAllProducts(query);
      setAllProducts(resp?.data.data);
      setProductTotal(resp.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await RepositoryRemote.catalog.deleteProduct(id);
      toast.success('Product deleted successfully');
      fetchGetAllProduct(getQuery());
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleHiddenProduct = async (id: string, isHidden?: boolean) => {
    try {
      await RepositoryRemote.catalog.hiddenProduct(id, { isHidden: isHidden ?? true });
      toast.success(isHidden ? 'Product hidden' : 'Product visible');
      fetchGetAllProduct(getQuery());
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleCopyToClipboard = async (id: string) => {
    try {
      const payload = await copyProductToClipboard(id);
      toast.success(`Đã copy "${payload.product.title}" — mở Create Product ở môi trường khác rồi bấm Paste sản phẩm`);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleActionProduct = (item: Product, key: string) => {
    switch (key) {
      case 'clipboard':
        handleCopyToClipboard(item._id);
        break;
      case 'edit':
        navigate(`/products/edit/${item._id}`);
        break;
      case 'view':
        navigate(`/product/${item._id}/${encodeURIComponent(item.title.toLocaleLowerCase().replace(/\s/g, '-'))}`, {
          state: { id: item.id },
        });
        break;
      case 'hidden':
        handleHiddenProduct(item._id, !item?.isHidden ?? true);
        break;
      case 'copy':
        navigate(`/products/edit/${item._id}?duplicate=true`);
        break;
      default:
        handleDeleteProduct(item._id);
        break;
    }
  };

  const handleGetSearchKey = (data: any) => {
    if (data) setSearchParams({ ...Object.fromEntries(searchParams), page: String(currentPage), limit: String(pageSize), ...data });
  };

  useEffect(() => {
    setSearchParams({ ...Object.fromEntries(searchParams), page: String(currentPage), limit: String(pageSize) });
  }, [currentPage, pageSize]);

  useEffect(() => {
    fetchGetAllProduct(getQuery());
  }, [location.search]);

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-stone-800">Products</h2>
          <p className="text-sm text-stone-400 mt-0.5">{productTotal} products available</p>
        </div>
        <Button type="primary" onClick={() => navigate(PATHS.PRODUCT_CREATE)} className="flex items-center gap-2">
          <Plus size={17} /> Create Product
        </Button>
      </div>

      {/* Filters */}
      <ProductManagerFilterForm page="products" total={productTotal} searchKey={handleGetSearchKey} className="mb-6" />

      {/* Product Grid */}
      <Spin spinning={loading}>
        {allProducts.length > 0 ? (
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
            {allProducts.map((product: Product) => (
              <ProductItem
                key={product._id}
                product={product}
                priceLabel="From"
                productionTime
                showAction
                actions={handleActionProduct}
              />
            ))}
          </ul>
        ) : (
          !loading && (
            <div className="flex justify-center py-20">
              <Empty description="No products found" />
            </div>
          )
        )}
      </Spin>

      {/* Pagination */}
      {productTotal > 0 && (
        <div className="mt-6 flex justify-end">
          <Pagination
            current={currentPage}
            total={productTotal}
            pageSize={pageSize}
            onChange={(p, ps) => {
              setCurrentPage(p);
              setPageSize(ps);
            }}
            showSizeChanger
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            showTotal={(total) => <span className="text-sm text-stone-500">{total} products</span>}
          />
        </div>
      )}
    </div>
  );
};

export default ProductManager;
