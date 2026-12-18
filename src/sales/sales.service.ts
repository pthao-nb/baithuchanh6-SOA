import { Injectable, HttpException, ServiceUnavailableException } from '@nestjs/common';
import { CheckoutDto } from './dto/checkout.dto';

const PRODUCT_URL = 'http://localhost:3001';
const ORDER_URL = 'http://localhost:3002';
const REPORT_URL = 'http://localhost:3003';

@Injectable()
export class SalesService {
  // Hàm dùng chung để gọi sang các dịch vụ khác, luôn gửi kèm token
  private async call(method: string, url: string, auth: string, body?: any) {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: auth },
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => null);

    if (!res) {
      throw new ServiceUnavailableException(`Không kết nối được dịch vụ: ${url}`);
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new HttpException(data?.message ?? `Lỗi khi gọi ${url}`, res.status);
    }
    return data;
  }

  // Bước 1: khách hàng xem sản phẩm (GET :3001/products)
  getProducts(auth: string) {
    return this.call('GET', `${PRODUCT_URL}/products`, auth);
  }

  // Bước 2: đặt hàng
  async checkout(dto: CheckoutDto, auth: string) {
    // 2.0 Gộp các dòng trùng sản phẩm, kiểm tra tồn kho, lấy giá hiện tại
    const merged = new Map<number, number>();
    for (const it of dto.items) {
      merged.set(it.product_id, (merged.get(it.product_id) ?? 0) + it.quantity);
    }

    const lines: { product: any; quantity: number }[] = [];
    for (const [productId, quantity] of merged) {
      const product = await this.call('GET', `${PRODUCT_URL}/products/${productId}`, auth);
      if (Number(product.quantity) < quantity) {
        throw new HttpException(
          `Sản phẩm "${product.name}" chỉ còn ${product.quantity}, không đủ ${quantity}`,
          400,
        );
      }
      lines.push({ product, quantity });
    }

    // 2.1 Tạo đơn hàng (POST :3002/orders)
    const order = await this.call('POST', `${ORDER_URL}/orders`, auth, {
      customerName: dto.customer_name,
      customerEmail: dto.customer_email,
    });

    const updated: { product: any }[] = [];
    try {
      for (const { product, quantity } of lines) {
        // 2.2 Thêm sản phẩm vào đơn (POST :3002/order_items), giá tại thời điểm đặt
        await this.call('POST', `${ORDER_URL}/order_items`, auth, {
          orderId: order.id,
          productId: product.id,
          productName: product.name,
          quantity,
          unitPrice: Number(product.price),
        });

        // 2.3 Cập nhật lại số lượng sản phẩm (PUT :3001/products/:id)
        await this.call('PUT', `${PRODUCT_URL}/products/${product.id}`, auth, {
          quantity: Number(product.quantity) - quantity,
        });
        updated.push({ product });
      }
    } catch (err) {
      // Có lỗi giữa chừng: trả lại tồn kho đã trừ và huỷ đơn
      for (const { product } of updated) {
        await this.call('PUT', `${PRODUCT_URL}/products/${product.id}`, auth, {
          quantity: Number(product.quantity),
        }).catch(() => null);
      }
      await this.call('PUT', `${ORDER_URL}/orders/${order.id}`, auth, {
        status: 'cancelled',
      }).catch(() => null);
      throw err;
    }

    // Trả về đơn hàng đầy đủ
    return this.call('GET', `${ORDER_URL}/orders/${order.id}`, auth);
  }

    // Bước 3: cập nhật trạng thái đơn hàng (PUT :3002/orders/:id)
  async updateOrderStatus(id: number, status: string, auth: string) {
    const order = await this.call('GET', `${ORDER_URL}/orders/${id}`, auth);
    if (order.status === 'cancelled') {
      throw new HttpException('Đơn hàng đã huỷ, không thể cập nhật', 400);
    }
    return this.call('PUT', `${ORDER_URL}/orders/${id}`, auth, { status });
  }

  // Bước 4: tạo báo cáo đơn hàng + báo cáo từng sản phẩm của đơn
  async createReport(orderId: number, auth: string) {
    const order = await this.call('GET', `${ORDER_URL}/orders/${orderId}`, auth);
    if (order.status !== 'completed') {
      throw new HttpException('Chỉ lập báo cáo cho đơn hàng đã completed', 400);
    }

    // Không lập báo cáo trùng cho cùng một đơn
    const existing = await this.call('GET', `${REPORT_URL}/reports/orders`, auth);
    if (existing.some((r: any) => Number(r.order_id) === orderId)) {
      throw new HttpException(`Đơn hàng #${orderId} đã có báo cáo`, 409);
    }

    // POST :3003/reports/orders
    const orderReport = await this.call('POST', `${REPORT_URL}/reports/orders`, auth, {
      orderId,
    });

    // POST :3003/reports/products (mỗi sản phẩm trong đơn)
    for (const item of order.items) {
      await this.call('POST', `${REPORT_URL}/reports/products`, auth, {
        orderReportId: orderReport.id,
        productId: item.productId,
      });
    }

    return this.call('GET', `${REPORT_URL}/reports/orders/${orderReport.id}`, auth);
  }

  // Thống kê bán hàng
  getOrderReports(auth: string) {
    return this.call('GET', `${REPORT_URL}/reports/orders`, auth);
  }
  getOrderReport(id: number, auth: string) {
    return this.call('GET', `${REPORT_URL}/reports/orders/${id}`, auth);
  }
  getProductReports(auth: string) {
    return this.call('GET', `${REPORT_URL}/reports/products`, auth);
  }
  getProductReport(id: number, auth: string) {
    return this.call('GET', `${REPORT_URL}/reports/products/${id}`, auth);
  }

    // Danh sách đơn hàng (GET :3002/orders)
  getOrders(auth: string) {
    return this.call('GET', `${ORDER_URL}/orders`, auth);
  }
}