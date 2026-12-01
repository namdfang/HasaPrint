import React, { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Select, Input as AntInput } from '@/components/compat';
import { CATEGORY_MAX_DEPTH, type Category } from 'shared';
import { RepositoryRemote } from '../../services';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { handleAxiosError } from '../../utils';
import { buildCategoryOptions, buildCategoryTree, collectCategoryIds, findCategoryPath } from '@/utils/category';

const categorySchema = z.object({
  name: z.string().min(1, 'Please input your name!'),
  code: z
    .string()
    .min(1, 'Please input category code!')
    .length(8, 'Category code must contain exactly 8 character(s)'),
  description: z.string().optional(),
  parentId: z.string().optional(),
});

type FieldType = z.infer<typeof categorySchema>;

interface CategoryCreateFormProps {
  categoryForm: any;
  dataFormDefault?: Partial<FieldType>;
}

const CategoryCreateForm: React.FC<CategoryCreateFormProps> = ({ categoryForm, dataFormDefault }) => {
  const [categoryParent, setCategoryPatent] = useState<Category[]>([]);

  const form = useForm<FieldType>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: '', code: '', description: '', parentId: undefined },
  });

  // Cha hợp lệ: chưa ở cấp cuối, không phải chính nó hoặc con/cháu của nó.
  const parentOptions = useMemo(() => {
    const selfId = (dataFormDefault as { _id?: string } | undefined)?._id;
    const tree = buildCategoryTree(categoryParent);
    const selfNode = selfId ? findCategoryPath(tree, selfId).pop() : undefined;
    const excluded = new Set(selfNode ? collectCategoryIds(selfNode) : []);
    return buildCategoryOptions(categoryParent).filter(
      (item) => item.depth < CATEGORY_MAX_DEPTH && !excluded.has(item.value),
    );
  }, [categoryParent, dataFormDefault]);

  const onFinish = (values: FieldType) => {
    categoryForm(values);
  };

  const handleGetCategories = async () => {
    try {
      const resp = await RepositoryRemote.catalog.getAllCategories();
      setCategoryPatent(resp?.data.data || []);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    handleGetCategories();
  }, []);

  useEffect(() => {
    form.reset({
      name: dataFormDefault?.name ?? '',
      code: dataFormDefault?.code ?? '',
      description: dataFormDefault?.description ?? '',
      parentId: dataFormDefault?.parentId,
    });
  }, [dataFormDefault]);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onFinish)} className="flex flex-col gap-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input placeholder="Category name" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Code</FormLabel>
              <FormControl>
                <Input placeholder="Category code" className="uppercase" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <AntInput.TextArea
                  placeholder="Description"
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="parentId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Parent Id</FormLabel>
              <FormControl>
                <Select
                  placeholder="Choose a category"
                  className="w-full"
                  showSearch
                  filterOption={(input, option): boolean =>
                    option?.children?.toString().toLowerCase().includes(input.toLowerCase()) || false
                  }
                  allowClear
                  value={field.value || undefined}
                  onChange={field.onChange}
                >
                  {parentOptions.map((item) => (
                    <Select.Option key={item.value} value={item.value}>
                      {item.label}
                    </Select.Option>
                  ))}
                </Select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="text-right">
          <Button type="primary" htmlType="submit">
            Save
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default CategoryCreateForm;
