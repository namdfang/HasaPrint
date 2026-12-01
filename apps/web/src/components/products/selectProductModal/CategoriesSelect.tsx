import React, { useEffect } from 'react';
import { CONFIG } from '../../../constants';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

const styleSelect = {
  backgroundColor: CONFIG.PRIMARY_BACKGROUND_COLOR,
  color: CONFIG.PRIMARY_COLOR,
  border: `1px solid ${CONFIG.PRIMARY_COLOR}`,
  borderRadius: '20px',
};

export default function CategoriesSelect({
  categories,
  setCategories,
  onSelect,
  selectedCategory,
  setSelectedCategory,
}: {
  categories: { id: string; name: string }[];
  setCategories: any;
  onSelect: (category: string) => void;
  selectedCategory: any;
  setSelectedCategory: any;
}) {
  const fetchCatagories = async (query: string) => {
    try {
      const resp = await RepositoryRemote.catalog.getCategories(query);
      const categories = resp?.data?.data;
      setCategories(
        categories.map((item: any) => {
          return { id: item._id, name: item.name };
        }),
      );
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    fetchCatagories('');
  }, []);

  const onSelectCategory = (id: string) => {
    setSelectedCategory(id);
    onSelect(id);
  };

  return (
    <div className="flex gap-1 font-semibold text-[#667085] mb-5">
      <div
        className="px-2 py-1 text-sm cursor-pointer hover:bg-gray-100 hover:text-primary transition-all duration-300 rounded-[20px]"
        onClick={() => onSelectCategory('')}
        style={selectedCategory === '' ? styleSelect : {}}
      >
        All products
      </div>
      {categories.map((category, index) => (
        <div
          key={index}
          className="px-2 py-1 text-sm cursor-pointer hover:bg-gray-100 hover:text-primary transition-all duration-300 rounded-[20px]"
          onClick={() => onSelectCategory(category.id)}
          style={selectedCategory === category.id ? styleSelect : {}}
        >
          {category.name}
        </div>
      ))}
    </div>
  );
}
