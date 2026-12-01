import React from 'react';

const colorOptions = [
  { name: 'White', value: '#fff' },
  { name: 'Black', value: '#000' },
  { name: 'Red', value: '#f00' },
  { name: 'Green', value: '#0f0' },
  { name: 'Blue', value: '#00f' },
  { name: 'Yellow', value: '#ff0' },
  { name: 'Cyan', value: '#0ff' },
  { name: 'Magenta', value: '#f0f' },
  { name: 'Silver', value: '#c0c0c0' },
  { name: 'Gray', value: '#808080' },
  { name: 'Maroon', value: '#800000' },
  { name: 'Olive', value: '#808000' },
  { name: 'Lime', value: '#00ff00' },
  { name: 'Teal', value: '#008080' },
  { name: 'Navy', value: '#000080' },
  { name: 'Purple', value: '#800080' },
  { name: 'Orange', value: '#ffa500' },
  { name: 'Brown', value: '#a52a2a' },
  { name: 'Pink', value: '#ffc0cb' },
  { name: 'Gold', value: '#ffd700' },
  { name: 'Violet', value: '#ee82ee' },
  { name: 'Indigo', value: '#4b0082' },
  { name: 'Turquoise', value: '#40e0d0' },
  { name: 'Beige', value: '#f5f5dc' },
  { name: 'Mint', value: '#3eb489' },
  { name: 'Lavender', value: '#e6e6fa' },
  { name: 'Salmon', value: '#fa8072' },
  { name: 'Coral', value: '#ff7f50' },
  { name: 'Khaki', value: '#f0e68c' },
  { name: 'Plum', value: '#dda0dd' },
  { name: 'Olive', value: '#808000' },
  { name: 'Crimson', value: '#dc143c' },
  { name: 'Ivory', value: '#fffff0' },
  { name: 'Azure', value: '#f0ffff' },
  { name: 'Fuchsia', value: '#ff00ff' },
  { name: 'Wheat', value: '#f5deb3' },
  { name: 'Lemon', value: '#fff700' },
  { name: 'Peach', value: '#ffdab9' },
  { name: 'Linen', value: '#faf0e6' },
  { name: 'Papaya', value: '#ffefd5' },
  { name: 'Light pink', value: '#FFB6C1' },
  { name: 'Ash', value: '#B2BEB5' },
  { name: 'forest green', value: '#228B22' },
  { name: 'sand', value: '#F5E7A2' },
  { name: 'sport grey', value: '#0B6623' },
  { name: 'royal blue', value: '#4169E1' },
];

export const convertDataSizeSelect = (data: string[]) => {
  return data.map((item) => ({ label: item, value: item }));
};

export const convertDataColorSelect = (data: string[]) => {
  return data.map((item) => ({
    label: (
      <div className="flex gap-2 items-center">
        <p
          className="w-[16px] h-[16px] border-[1px] border-solid border-gray-200 rounded-sm shrink-0"
          style={{
            backgroundColor:
              colorOptions.find((option) => option.name.toLocaleLowerCase() === item.toLocaleLowerCase())?.value ||
              '#000',
          }}
        />
        <p>{item}</p>
      </div>
    ),
    value: item,
  }));
};
