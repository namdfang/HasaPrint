import { CloudUpload } from '@/components/icons';
import { Spin, Select, Upload } from '@/components/compat';
import React from 'react';
import { ProductionLine } from 'shared';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { CONFIG } from '../../../../constants';

const productionLineOption = [
  {
    label: 'Standard',
    value: ProductionLine.Standard,
  },
  {
    label: 'Flashship line 3',
    value: ProductionLine.FlashShipLine3,
  },
  {
    label: 'Flashship line 6',
    value: ProductionLine.FlashShipLine6,
  },
];

function UploadLabel({ onChange }: { onChange: (file: Blob | null) => void }) {
  const handleFileUpload = (file: Blob) => {
    onChange(file);

    return false;
  };

  const onDeleteFile = () => {
    onChange(null);
  };

  return (
    <div
      className="px-10 bg-[#F2F4F7] w-full rounded flex items-center justify-center py-3"
      style={{ border: `1px dashed ${CONFIG.PRIMARY_COLOR}` }}
    >
      <Upload
        accept=".pdf"
        beforeUpload={handleFileUpload}
        multiple={false}
        className="cursor-pointer"
        onRemove={onDeleteFile}
        maxCount={1}
      >
        <div className="flex flex-col justify-center items-center">
          <CloudUpload size={36} style={{ color: CONFIG.PRIMARY_COLOR }} />
          <p className="font-semibold " style={{ color: CONFIG.PRIMARY_COLOR }}>
            Click to upload
          </p>
        </div>
      </Upload>
    </div>
  );
}

export default function PlatformInfo({
  uploadFile,
  loadingLabel,
}: {
  uploadFile: (file: Blob | null) => void;
  loadingLabel?: boolean;
}) {
  return (
    <div className="bg-white rounded-md p-7" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
      <div>
        <h4 className="mb-4">Platform's information</h4>
        <div className="flex gap-5 justify-between">
          <FormField
            name="externalId"
            render={({ field }) => (
              <FormItem className="flex-1 font-semibold">
                <FormLabel>External ID</FormLabel>
                <FormControl>
                  <Input placeholder="Enter external ID" {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </div>
      <div className="flex gap-10">
        <div className="flex gap-5 items-start flex-1">
          <div className="flex-1">
            <h4 className="mb-2">
              <span className="text-[#ff4d4f]">*</span> Upload shipping label (4x6 inches PDF only)
            </h4>
            <Spin spinning={loadingLabel}>
              <FormField
                name="externalLink"
                render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormControl>
                      <UploadLabel
                        onChange={(file) => {
                          field.onChange(file);
                          uploadFile(file);
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Spin>
          </div>
        </div>
        <div className="flex-1 flex justify-between gap-5">
          <div>
            <h4 className="mb-2">Label service</h4>
            <div
              className="px-10 bg-[#F2F4F7] w-fit rounded flex items-center"
              style={{ border: `1px solid ${CONFIG.PRIMARY_COLOR}` }}
            >
              <img
                src="https://cdn.printverse.press/image/b6/aHR0cHM6Ly9hcHAuZ2Vhcm1lbnQuY29tL3N0YXRpYy9tZWRpYS90aWt0b2suYjljYWFjYWIucG5n.png"
                width={100}
                alt="logo tiktok"
              />
            </div>
          </div>
        </div>
      </div>
      <div className="w-[200px]">
        <FormField
          name="productionLine"
          render={({ field }) => (
            <FormItem className="flex-1 font-semibold">
              <FormLabel>Production line</FormLabel>
              <FormControl>
                <Select
                  showSearch
                  filterOption={(input, option): boolean =>
                    option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
                  }
                  value={field.value}
                  onChange={field.onChange}
                  className="w-full"
                  options={productionLineOption}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </div>
  );
}
