import { PAGE_SIZE_OPTIONS, type ProductVariant } from 'shared';

export const handleOptionVariantNames = (optionNames: string[], variants: ProductVariant[]) => {
  return (
    optionNames &&
    optionNames.map((optionName, index) => {
      const variantsProduct = {
        key: `option${index + 1}`,
        name: optionName,
        values: Array.from(new Set(variants?.map((variant: any) => variant.options[index]))),
        select: '',
      };

      const result = {
        ...variantsProduct,
        values: variantsProduct.values.filter((item: string) => item !== undefined),
      };

      return result;
    })
  );
};

export const handleOptionNames = (optionNames: string[], variants: ProductVariant[]) => {
  return (
    optionNames &&
    optionNames.map((optionName, index) => {
      const variantsProduct = {
        key: `option${index + 1}`,
        name: optionName,
        values: Array.from(new Set(variants?.map((variant: any) => variant[`option${index + 1}`]))),
        select: '',
      };

      const result = {
        ...variantsProduct,
        values: variantsProduct.values.filter((item: string) => item !== undefined),
      };

      return result;
    })
  );
};

export const handleGetVariant = (variants: ProductVariant[], options: string[]) => {
  if (!variants || !variants?.length) return null;
  const selectedVariant = variants.find((variant) => {
    return variant.options.every((option, index) => option === options[index]);
  });

  return selectedVariant;
};

export const handleGetVariantProvider = (variants: ProductVariant[], options: string[], providerId?: string) => {
  if (!variants || !variants?.length) return null;
  const selectedVariant = variants
    .filter((variant) => variant.providerId === providerId)
    .find((variant) => {
      return variant.options.every((option, index) => option === options[index]);
    });

  return selectedVariant;
};

export const handleGetPriceByVariant = (variants: ProductVariant[], options: any) => {
  const selectedVariant = variants.find((variant: any) => {
    return Object.keys(options).every((key) => variant[key] === options[key]);
  });

  return selectedVariant;
};

export const extractOptions = (productInfo: any) => {
  const options: Record<string, string> = {};
  productInfo.optionNames.forEach((optionName: any, index: number) => {
    options[`option${index + 1}`] = productInfo[`option${index + 1}`];
  });

  return options;
};

export const getTablePagination = (pageNumber: number, pageSize: number, total: number) => {
  return {
    page: pageNumber,
    pageSize,
    total,
    pageSizeOptions: PAGE_SIZE_OPTIONS,
    showSizeChanger: true,
  };
};
