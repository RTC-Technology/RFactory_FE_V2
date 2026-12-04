export interface GoodsReceiptDto {
       id: number;
       receiptNo: string;
       warehouseId: number;
       supplierId?: number | null;
       referenceType?: string | null;
       /**
        * Phiếu nhập kho thành phẩm (`receiptType = 2`) phải trỏ tới Lệnh sản xuất: backend
        * (`QcWarehouseGateService`) đọc chính trường này để đối chiếu Trạng thái KTCL và cộng
        * số lượng đã nhập kho trước đó của lệnh.
        */
       referenceId?: number | null;
       receiptDate: string;
       remark?: string | null;
       approvedBy?: number | null;
       approvedDate?: string | null;
       postedBy?: number | null;
       postedDate?: string | null;
       receiptType: number;
}


export enum GoodsReceiptStatus {
       Purchase = 1,
       Production = 2,
       Return = 3,
       TransferIn = 4,
       Adjustment = 5,
}

export interface GoodsReceiptDetailDto {
       id: number;
       goodsReceiptId: number;
       productId: number;
       unitId: number;
       locationId?: number | null;
       lotNo?: string | null;
       serialNo?: string | null;
       quantity: number;
       receivedQty: number;
       unitPrice?: number | null;
       remark?: string | null;
       receiptNo?: string | null;
       receiptDate?: string | null;
       expireDate?: string | null;
       productCode?: string | null;
       productName?: string | null;
       status?: number | null;
       // defaultUnitId?: number | null;
       unitCode?: string | null;
       unitName?: string | null;
       defaultUnitId: number;
       defaultQuantity?: number | null;
}


/**
 * Một dòng gửi kèm phiếu nhập. `id` bằng 0 là dòng mới; giá trị khác phải là dòng đang
 * thuộc chính phiếu đó. Không có `goodsReceiptId` — phiếu chứa payload tự gán.
 */
export interface GoodsReceiptLineRequest {
       id: number;
       productId: number;
       unitId: number;
       locationId?: number | null;
       lotNo?: string | null;
       serialNo?: string | null;
       quantity: number;
       receivedQty: number;
       unitPrice?: number | null;
       remark?: string | null;
       expireDate?: string | null;
}

export type GoodsReceiptRequest = Omit<GoodsReceiptDto, 'id'> & {
       /**
        * Toàn bộ danh sách dòng, thay thế những gì phiếu đang có: dòng vắng mặt sẽ bị xoá.
        * Bỏ trống (undefined) nếu chỉ sửa phần đầu phiếu — mảng rỗng nghĩa là "phiếu này
        * không còn dòng nào".
        */
       goodsReceiptDetails?: GoodsReceiptLineRequest[];
};

export type GoodsReceiptDetailRequest = Omit<GoodsReceiptDetailDto, 'id'>;

/**
 * Dữ liệu gợi ý để lập Phiếu nhập kho thành phẩm trực tiếp từ Phiếu kiểm tra chất lượng
 * đã "Đồng ý nhập kho" (Guide #8). Backend: `GET api/goods-receipt/receipts/from-qc/{id}`.
 */
export interface GoodsReceiptQcPrefillDto {
       inspectionExecutionId: number;
       executionNo?: string | null;
       productionOrderId?: number | null;
       productionOrderNo?: string | null;
       productId: number;
       productCode?: string | null;
       productName?: string | null;
       unitId?: number | null;
       unitName?: string | null;
       /** Số lượng được phép nhập kho (số lượng đã kiểm tra đạt). */
       quantity: number;
       /** Số lượng đã nhập kho trước đó của Lệnh sản xuất này. */
       receivedQuantity: number;
       /** Số lượng còn được phép nhập kho = Đã kiểm tra - Đã nhập. */
       remainingQuantity: number;
       lotNo?: string | null;
       approvedForWarehouse: boolean;
       /** 0 = Chưa kiểm tra, 1 = Đồng ý nhập kho, 2 = Không đồng ý nhập kho. */
       qcStatus: number;
       qcStatusName: string;
       completedAt?: string | null;
       inspectorId?: number | null;
       remark?: string | null;
       /** `true` khi phiếu kiểm tra đủ điều kiện sinh phiếu nhập kho thành phẩm. */
       canCreateReceipt: boolean;
       /** Giải thích lý do khi `canCreateReceipt` = `false`. */
       message?: string | null;
}



export const GOODS_RECEIPT_TYPES = [
       {
              labelKey: 'goodsReceipt.receiptType.purchase',
              value: 1,
       },
       {
              labelKey: 'goodsReceipt.receiptType.production',
              value: 2,
       },
       {
              labelKey: 'goodsReceipt.receiptType.return',
              value: 3,
       },
       {
              labelKey: 'goodsReceipt.receiptType.transferIn',
              value: 4,
       },
       {
              labelKey: 'goodsReceipt.receiptType.adjustment',
              value: 5,
       },
];
