import { zodResolver } from '@hookform/resolvers/zod';
import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Modal, Switch, Tree } from '@/components/compat';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';

interface TreeNodeData {
  title: string;
  key: string;
  children?: TreeNodeData[];
}

const treeData: TreeNodeData[] = [
  {
    title: 'Product',
    key: '0-1-2',
    children: [
      { title: 'View', key: '0' },
      { title: 'Edit', key: '1' },
      { title: 'Create', key: '2' },
    ],
  },
  {
    title: 'Tracking',
    key: '3-4-5',
    children: [
      { title: 'View', key: '3' },
      { title: 'Edit', key: '4' },
      { title: 'Create', key: '5' },
    ],
  },
];

const customRoleSchema = z.object({
  name: z.string().min(1, 'Please input your role name'),
  description: z.string().optional(),
});

type CustomRoleFormValues = z.infer<typeof customRoleSchema>;

interface CustomRoleForm {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: any) => void;
  activeRole?: any;
  permissionsRole?: any;
}

const CustomRoleForm: React.FC<CustomRoleForm> = ({
  modalTitle,
  isOpenModal,
  dataDefault,
  onFinish,
  activeRole,
  permissionsRole,
}) => {
  const [openModal, setOpenModal] = isOpenModal;
  const [active, setActive] = activeRole;
  const [permissions, setPermissions] = permissionsRole;

  const form = useForm<CustomRoleFormValues>({
    resolver: zodResolver(customRoleSchema),
    defaultValues: { name: '', description: '' },
  });

  useEffect(() => {
    if (dataDefault) {
      form.reset({
        name: dataDefault.name ?? '',
        description: dataDefault.description ?? '',
      });
      setActive(dataDefault.status === '1');
      setPermissions(dataDefault.permissionIds);
    }
  }, [dataDefault]);

  const onCheck = (checkedKeys: any) => {
    setPermissions(checkedKeys);
  };

  return (
    <Modal
      title={modalTitle}
      open={openModal}
      footer={false}
      onCancel={() => {
        setOpenModal(false);
      }}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onFinish)} autoComplete="off" className="flex flex-col gap-4">
          <FormField
            control={form.control}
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
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div>
            <p className="mb-4">Select areas which user can access</p>
            <Tree
              checkable
              defaultExpandedKeys={['0-1-2']}
              onCheck={onCheck}
              checkedKeys={permissions}
              treeData={treeData}
            />
          </div>

          <div>
            <p className="mb-4">Active ?</p>
            <Switch
              defaultChecked={dataDefault?.status === '1'}
              checked={active}
              onChange={(e) => {
                setActive(e);
              }}
              style={{ marginBottom: '20px' }}
            />
          </div>

          <Button type="primary" htmlType="submit" className="w-full">
            Save
          </Button>
        </form>
      </Form>
    </Modal>
  );
};

export default CustomRoleForm;
