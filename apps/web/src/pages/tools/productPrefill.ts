import { v4 as uuidv4 } from 'uuid';
import { Status, type Provider, type ResImage } from 'shared';

export interface PrefillVariantData {
  price: number | '';
  providerSku?: string;
}

export interface ProductPrefillInput {
  title: string;
  description: string;
  sizeGuide?: string;
  printGuide?: string;
  importantNotes?: string;
  productionTime?: [number, number] | null;
  shippingTime?: [number, number] | null;
  images: ResImage[];
  categoryId: string;
  provider: Provider;
  colors: string[];
  sizes: string[];
  variantData: (color: string, size: string) => PrefillVariantData | undefined;
}

const newId = (prefix: string) => `${prefix}_${uuidv4().substring(0, 8)}`;

// Dựng prefill cho form Create Product (navigate state.prefill) theo đúng shape form dùng ở chế độ edit:
// variantsSetting Color × Size + providers[].dataTable với key khớp variantName.id-option.id.
export function buildProductPrefill(input: ProductPrefillInput) {
  const colorVar = {
    variantName: { id: newId('VA'), value: 'Color' },
    options: input.colors.map((value) => ({ id: newId('OP'), value })),
    isDone: true,
  };
  const sizeVar = {
    variantName: { id: newId('VA'), value: 'Size' },
    options: input.sizes.map((value) => ({ id: newId('OP'), value })),
    isDone: true,
  };
  const variantsSetting = [colorVar, sizeVar];

  // Thứ tự combination phải khớp generateCombinations của form: color-major rồi tới size
  const dataTable = colorVar.options.flatMap((colorOpt) =>
    sizeVar.options.map((sizeOpt) => {
      const data = input.variantData(colorOpt.value, sizeOpt.value);

      return {
        key: `${colorVar.variantName.id}-${colorOpt.id}&${sizeVar.variantName.id}-${sizeOpt.id}`,
        Color: colorOpt.value,
        Size: sizeOpt.value,
        options: [colorOpt.value, sizeOpt.value],
        price: data ? data.price : '',
        providerPrice: '',
        weight: '',
        shippingFee: '',
        extraItemFee: '',
        providerSku: data?.providerSku ?? '',
        sku: '',
      };
    }),
  );

  return {
    imagesData: input.images.map((image) => ({ ...image, name: image.fileName, status: 'done', url: image.thumbUrl })),
    title: input.title,
    description: input.description,
    sizeGuide: input.sizeGuide ?? '',
    printGuide: input.printGuide ?? '',
    importantNotes: input.importantNotes ?? '',
    categoryId: input.categoryId,
    ...(input.productionTime ? { productionTimeStart: input.productionTime[0], productionTimeEnd: input.productionTime[1] } : {}),
    ...(input.shippingTime ? { shippingTimeStart: input.shippingTime[0], shippingTimeEnd: input.shippingTime[1] } : {}),
    variantsSetting,
    providers: [
      {
        _id: input.provider._id,
        name: input.provider.name,
        status: Status.Active,
        providerId: input.provider._id,
        type: (input.provider as { type?: string }).type,
        dataTable,
        variantsSetting,
      },
    ],
  };
}
