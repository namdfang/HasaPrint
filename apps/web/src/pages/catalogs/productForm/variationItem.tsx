import { Button } from '@/components/compat';
import { Plus, SquarePen, Trash2 } from '@/components/icons';
import React, { useState } from 'react';
import { useFieldArray, type UseFormReturn } from 'react-hook-form';
import type { Provider } from 'shared';
import { v4 as uuidv4 } from 'uuid';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { getPathByIndex } from '../../../utils';
import type { ProductFormValues } from '.';

export default function VariationItem({
  form,
  index,
  fields,
  remove,
  selectedProviderData,
  dataTableRef,
}: {
  form: UseFormReturn<ProductFormValues>;
  index: number;
  fields: unknown[];
  remove: (index: number) => void;
  selectedProviderData: any;
  dataTableRef: any;
}) {
  const productId = getPathByIndex(4);
  const variants = form.watch('variantsSetting');

  const {
    fields: optionFields,
    append: addOption,
    remove: removeOption,
  } = useFieldArray({ control: form.control, name: `variantsSetting.${index}.options` });

  const isDisabledDoneButton = () => {
    if (!variants[index]?.variantName?.value) return true;
    if (
      variants.find(
        (variant: any, variantIndex: any) =>
          variantIndex !== index && variant.variantName.value === variants[index].variantName.value,
      )
    ) {
      return true;
    }
    if (variants[index]?.options?.some((option: any) => !option.value)) return true;
    if (
      variants[index]?.options?.some(
        (option: any, optionIndex: any) =>
          variants[index].options.findIndex(
            (o: any, oIndex: any) => oIndex !== optionIndex && o.value === option.value,
          ) !== -1,
      )
    ) {
      return true;
    }

    return false;
  };

  const [isDone, setDone] = useState(!!(productId && !isDisabledDoneButton()));

  const handleSetDone = () => {
    if (isDisabledDoneButton()) {
      return;
    }
    setDone(true);
    form.setValue(
      'providers',
      form.getValues('providers').map((provider: Provider) => {
        if (provider._id === selectedProviderData._id) {
          return {
            ...provider,
            variantsSetting: variants,
            dataTable: dataTableRef,
          };
        }

        return provider;
      }),
    );
  };

  return (
    <>
      <div
        className={`flex justify-between items-center bg-[#F5F5F5] p-5 rounded-md mb-5 pb-5 transition-all duration-300 ease-in-out ${!isDone ? 'hidden' : 'block'}`}
      >
        <div className="flex-1">
          <p className="text-[16px] font-semibold text-[#313030eb]">{variants[index]?.variantName?.value}</p>
          <div className="flex gap-1 mt-2 flex-wrap">
            {variants[index]?.options?.map((option: any) => (
              <p
                key={option.id}
                className="bg-[#DCDCDC] rounded-xl px-2 font-semibold w-fit text-[#313030eb] text-[14px]"
              >
                {option.value}
              </p>
            ))}
          </div>
        </div>
        <p className=" cursor-pointer font-semibold flex gap-2 items-center" onClick={() => setDone(false)}>
          <SquarePen size={18} />
        </p>
      </div>
      <div
        className={`bg-[#F5F5F5] p-5 rounded-md mb-5 pb-5 transition-all duration-300 ease-in-out ${isDone ? 'hidden' : 'block'}`}
      >
        <FormField
          control={form.control}
          name={`variantsSetting.${index}.variantName.value`}
          render={({ field }) => (
            <FormItem className="mb-5">
              <FormLabel className="font-semibold">Variant Name</FormLabel>
              <FormControl>
                {/* Tên trục khoá cố định Color / Size — không cho đổi hay xoá trục */}
                <div className="flex gap-2 items-center">
                  <Input className="rounded-sm" placeholder="Variant Name" {...field} disabled readOnly />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <p className="font-semibold text-[14px] mb-2">
          <span className="text-[#ff4d4f] font-bold">*</span> Option
        </p>

        {optionFields.map((optionField, optionIndex) => (
          <FormField
            key={optionField.id}
            control={form.control}
            name={`variantsSetting.${index}.options.${optionIndex}.value`}
            render={({ field }) => (
              <FormItem className="mb-2">
                <FormControl>
                  <div className="flex gap-2 items-center">
                    <Input className="rounded-sm" placeholder="Option" {...field} />
                    {optionFields.length > 1 ? (
                      <Trash2
                        className="cursor-pointer"
                        color="#0000008c"
                        onClick={() => removeOption(optionIndex)}
                        size={17}
                      />
                    ) : (
                      <div className="w-[17px] h-[17px]" />
                    )}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}

        <p
          onClick={() => addOption({ id: `OP_${uuidv4().substring(0, 8)}`, value: '' })}
          className="flex gap-2 items-center text-[14px] font-semibold mt-4 cursor-pointer"
        >
          <Plus size={16} /> Add option
        </p>
        <Button type="primary" onClick={handleSetDone} className="mt-5" disabled={isDisabledDoneButton()}>
          Done
        </Button>
      </div>
    </>
  );
}
