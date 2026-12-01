/* eslint-disable max-len */
/* eslint-disable quote-props */
/* eslint-disable @typescript-eslint/quotes */
import axios from 'axios';
import { wrapper } from 'axios-cookiejar-support';
import { csvFormat } from 'd3-dsv';
import FormData from 'form-data';
import fs from 'fs';
import { parse as parseHtml } from 'node-html-parser';
import qs from 'querystring';
import { myNanoid } from 'shared';
import tough from 'tough-cookie';

import type { OrderDocument } from '@/modules/order/order.entity';
import { getOptionValue } from '@/utils';

import type { ApiConfigService } from './api-config.service';

// Create a cookie jar
const cookieJar = new tough.CookieJar();

const beefunAxios = wrapper(
  axios.create({
    baseURL: 'http://customer.beefun.vn',
    timeout: 30_000,
    maxRedirects: 10,
    jar: cookieJar,
    headers: {
      Accept:
        'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
      'Accept-Language': 'en-US,en;q=0.9',
      'Cache-Control': 'max-age=0',
      Connection: 'keep-alive',
      DNT: '1',
      Origin: 'http://customer.beefun.vn',
      Referer: 'http://customer.beefun.vn/',
      'Upgrade-Insecure-Requests': '1',
      'User-Agent':
        'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
    },
  }),
);

const PRODUCT_TITLE_MAP: Record<string, string> = {
  'baseball jersey': 'Baseball Jersey',
  't-shirt 3d': 'T-Shirt 3D',
  'hawaii shirts': 'Hawaii',
};

const BEEFUN_CACHE: {
  cookies: string;
  lastLogin: number;
  token: string;
} = {
  cookies: '',
  lastLogin: 0,
  token: '',
};

// @cspell:disable
// const SAMPLE_TSV_STRING = `Order Number	Phone (Billing)	First Name (Shipping)	Last Name (Shipping)	Address 1 (Shipping)	Address 2 (Shipping)	City (Shipping)	State (Shipping)	Postcode (Shipping)	Country (Shipping)	Country Code (Shipping)	SKU (Design Name)	Style	Color	Size	Shirt/Pants	Quantity	Vendor	Note	Design Url	TrackingNumber	LabelUrl
// 05232848		Tracey Gillespie	Tracey Gillespie	63 Yarrowlow Street	63 Yarrowlow Street	Goulburn	NSW	2580	Australia	Australia	QL-HA1	Polo	3D Print	5XL		1	HasaPrint		http://google.com
// 05232848		Tracey Gillespie	Tracey Gillespie	63 Yarrowlow Street	63 Yarrowlow Street	Goulburn	NSW	2580	Australia	Australia	QL-HA2	Polo	3D Print	3XL		1	HasaPrint		http://google.com		`;
// @cspell:enable

type Goods = {
  SkuName: string;
  Quantity: string;
  Style: string;
  GoodsType: string;
  Size: string;
  Color: string;
  Vendor: string;
  DesignUrl: string;
  // OrderNumber: string;
};

type ShippingAddress = {
  FirstName: string;
  LastName: string;
  Email?: string;
  PhoneNumber?: string;
  Address1: string;
  Address2?: string;
  Country: string;
  City: string;
  Province: string;
  ZipCode: string;
};

type InputOrderData = {
  Goods: Goods[];
  ShippingAddress: ShippingAddress;
  LabelUrl: string;
};

type OrderCsvRow = {
  'Order Number': string;
  'Phone (Billing)'?: string;
  'First Name (Shipping)': string;
  'Last Name (Shipping)': string;
  'Address 1 (Shipping)': string;
  'Address 2 (Shipping)'?: string;
  'City (Shipping)': string;
  'State (Shipping)': string;
  'Postcode (Shipping)': string;
  'Country (Shipping)': string;
  'Country Code (Shipping)': string;
  'SKU (Design Name)': string;
  Style: string;
  Color: string;
  Size: string;
  'Shirt/Pants': string;
  Quantity: string;
  Vendor: string;
  Note: string;
  'Design Url': string;
  TrackingNumber: string;
  LabelUrl: string;
};

export class BeefunService {
  private username: string;

  private password: string;

  constructor(private readonly configService: ApiConfigService) {
    this.username = this.configService.beefun.username;
    this.password = this.configService.beefun.password;
  }

  private convertToFormData(data: InputOrderData) {
    const formData = new FormData();

    for (const [index, item] of data.Goods.entries()) {
      formData.append(`Goods[${index}][SkuName]`, item.SkuName);
      formData.append(`Goods[${index}][Quantity]`, item.Quantity);
      formData.append(`Goods[${index}][Style]`, item.Style);
      formData.append(`Goods[${index}][GoodsType]`, item.GoodsType);
      formData.append(`Goods[${index}][Size]`, item.Size);
      formData.append(`Goods[${index}][Color]`, item.Color);
      formData.append(`Goods[${index}][Vendor]`, item.Vendor);
    }

    const address = data.ShippingAddress;
    formData.append('ShippingAddress.FirstName', address.FirstName);
    formData.append('ShippingAddress.LastName', address.LastName);
    formData.append('ShippingAddress.Email', address.Email || '');
    formData.append('ShippingAddress.PhoneNumber', address.PhoneNumber || '0000000000');
    formData.append('ShippingAddress.Address1', address.Address1);
    formData.append('ShippingAddress.Address2', address.Address2 || '');
    formData.append('ShippingAddress.Country', address.Country);
    formData.append('ShippingAddress.City', address.City);
    formData.append('ShippingAddress.Province', address.Province);
    formData.append('ShippingAddress.ZipCode', address.ZipCode);

    return formData;
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  private formatInputOrderData(order: OrderDocument): InputOrderData {
    if (!order.shippingAddress) {
      throw new Error('Shipping address not found');
    }

    if (!order.lineItems) {
      throw new Error('Line items not found');
    }

    if (!order.labelFile || !order.labelFile.url) {
      throw new Error('Label url not found');
    }

    const inputData: InputOrderData = {
      Goods: order.lineItems.map((lineItem) => {
        if (!lineItem.frontArtwork && !lineItem.backArtwork) {
          throw new Error('No artwork found');
        }

        const productStyle = PRODUCT_TITLE_MAP[lineItem.productTitle.toLowerCase()];

        if (!productStyle) {
          throw new Error('Product style not found');
        }

        if (!lineItem.providerDesignSku) {
          throw new Error('Provider design sku not found');
        }

        if (!lineItem.frontArtwork || !lineItem.frontArtwork.url) {
          throw new Error('Front artwork url not found');
        }

        const productSize = getOptionValue(lineItem.options, lineItem.optionNames, 'Size');

        if (!productSize) {
          throw new Error('Product size not found');
        }

        let productColor = getOptionValue(lineItem.options, lineItem.optionNames, 'Color');

        if (!productColor) {
          // throw new Error('Product color not found');
          productColor = '3D Print';
        }

        return {
          SkuName: lineItem.providerDesignSku,
          Quantity: String(lineItem.quantity),
          Style: productStyle,
          GoodsType: '0',
          Size: productSize,
          Color: productColor,
          Vendor: 'HasaPrint',
          DesignUrl: lineItem.frontArtwork.url,
        };
      }),
      ShippingAddress: {
        FirstName: order.shippingAddress.firstName,
        LastName: order.shippingAddress.lastName ?? order.shippingAddress.firstName,
        Email: order.shippingAddress.email,
        PhoneNumber: order.shippingAddress.phone,
        Address1: order.shippingAddress.addressLine1,
        Address2: order.shippingAddress.addressLine2,
        Country: order.shippingAddress.country,
        City: order.shippingAddress.city,
        Province: order.shippingAddress.region,
        ZipCode: order.shippingAddress.zip,
      },
      LabelUrl: order.labelFile.url,
    };

    console.log(inputData);

    return inputData;
  }

  async login() {
    if (Date.now() - BEEFUN_CACHE.lastLogin < 12 * 60 * 60 * 1000) {
      return true;
    }

    const payload = qs.stringify({
      account: this.username,
      password: this.password,
    });
    const response = await beefunAxios({
      method: 'post',
      url: '/Auth/Login',
      data: payload,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });
    const { data } = response;

    if (!data.includes('/Auth/Login')) {
      const cookieString = cookieJar.getCookieStringSync('http://customer.beefun.vn');

      BEEFUN_CACHE.cookies = cookieString;
      BEEFUN_CACHE.lastLogin = Date.now();

      return true;
    }

    throw new Error('Beefun login error');
  }

  async getOrderDetail(orderId: string) {
    const { data } = await beefunAxios.get(`/Order/Detail?orderNumber=${orderId}`);

    return data;
  }

  async confirmAddOrder(formData: FormData) {
    const { data } = await beefunAxios.post(`/Order/ConfirmAdd`, formData);

    console.log(data);

    return data;
  }

  async saveNewOrder(formData: FormData) {
    const { data } = await beefunAxios.post(`/Order/SaveNewOrder`, formData);

    return data;
  }

  async createNewOrder(order: OrderDocument) {
    const inputData = this.formatInputOrderData(order);
    const formData = this.convertToFormData(inputData);

    await this.login();
    await this.confirmAddOrder(formData);
    const data = await this.saveNewOrder(formData);

    if (typeof data === 'object') {
      if (data.message === '' || data.message.includes('A new order is created')) {
        return true;
      }

      console.log(data);

      throw new Error('Create new order error');
    }

    console.log(data);

    throw new Error('Create new order error');
  }

  async uploadOrdersCsv(csvString: string) {
    const fileName = './tmp/beefun-order-csv/' + myNanoid() + '.csv';
    fs.writeFileSync(fileName, csvString, 'utf8');
    const formData = new FormData();
    formData.append('file', fs.createReadStream(fileName));
    const { data } = await beefunAxios.post('/Order/ExtractOrders', formData);

    return data;
  }

  async saveImportedOrders() {
    const { data } = await beefunAxios.post(`/Order/SaveImportedOrders`);

    return data;
  }

  async searchOrder(orderId: string) {
    const { data } = await beefunAxios.post(`/Order/Search`, `OrderNumber=${orderId}&CreatedDateFrom=&CreatedDateTo=`, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });

    const document = parseHtml(data.html as string);

    let orderNumber = // eslint-disable-next-line unicorn/prefer-dom-node-text-content
      (document.querySelector('[href*="/Order/Detail"]') as unknown as HTMLAnchorElement).innerText;
    console.log(orderNumber);
    orderNumber = orderNumber.split('\n')[0].trim();

    return {
      orderNumber,
    };
  }

  async createSingleOrderCsv(order: OrderDocument) {
    const inputData = this.formatInputOrderData(order);

    // const sampleOrder = tsvParse(SAMPLE_TSV_STRING)[0] as OrderCsvRow;
    if (!order.tracking || !order.tracking.trackingNumber) {
      throw new Error('Order tracking number not found');
    }

    const externalOrderNumber = order.externalId + '|' + order.code;

    const orderData: OrderCsvRow[] = inputData.Goods.map((goodItem) => ({
      'Order Number': externalOrderNumber,
      'Phone (Billing)': inputData.ShippingAddress.PhoneNumber,
      'First Name (Shipping)': inputData.ShippingAddress.FirstName,
      'Last Name (Shipping)': inputData.ShippingAddress.FirstName,
      'Address 1 (Shipping)': inputData.ShippingAddress.Address1,
      'Address 2 (Shipping)': inputData.ShippingAddress.Address2,
      'City (Shipping)': inputData.ShippingAddress.City,
      'State (Shipping)': inputData.ShippingAddress.Province,
      'Postcode (Shipping)': inputData.ShippingAddress.ZipCode,
      'Country (Shipping)': inputData.ShippingAddress.Country,
      'Country Code (Shipping)': inputData.ShippingAddress.Country,
      'SKU (Design Name)': goodItem.SkuName,
      Style: goodItem.Style,
      Color: goodItem.Color,
      Size: goodItem.Size,
      'Shirt/Pants': 'S',
      Quantity: goodItem.Quantity,
      Vendor: goodItem.Vendor,
      Note: '',
      'Design Url': goodItem.DesignUrl,
      TrackingNumber: order.tracking!.trackingNumber,
      LabelUrl: inputData.LabelUrl,
    }));

    console.log(orderData);

    const csvString = csvFormat(orderData);

    await this.login();
    let data = await this.uploadOrdersCsv(csvString);
    data = await this.saveImportedOrders();
    console.log(data);
    // const data = await this.saveNewOrder('formData');

    if (typeof data === 'object') {
      if (data.message === '' || data.message.includes('A new order is created')) {
        const beefunOrder = await this.searchOrder(externalOrderNumber);

        console.log(beefunOrder);

        return beefunOrder.orderNumber;
      }

      console.log(data);

      throw new Error('Create new order error');
    }

    console.log(data);

    throw new Error('Create new order error');
  }

  async cancelOrder(orderId: string, title: string, content: string) {
    const payload = qs.stringify({
      ManufacturingNumber: orderId,
      Type: 'Cancel',
      Title: title,
      Content: content,
      password: this.password,
    });
    const { data } = await beefunAxios.post('/Auth/Login', payload);

    console.log(data);

    return true;
  }
}
