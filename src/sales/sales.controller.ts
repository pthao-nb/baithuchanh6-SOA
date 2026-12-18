import {
  Body, Controller, Get, Headers, Param, ParseIntPipe, Post, Put, UseGuards,
} from '@nestjs/common';
import { SalesService } from './sales.service';
import { CheckoutDto } from './dto/checkout.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { AuthGuard } from '../auth/auth.guard';

@UseGuards(AuthGuard)
@Controller('sales')
export class SalesController {
  constructor(private readonly salesService: SalesService) {}

  @Get('products')
  getProducts(@Headers('authorization') auth: string) {
    return this.salesService.getProducts(auth);
  }

  @Get('orders')
  getOrders(@Headers('authorization') auth: string) {
    return this.salesService.getOrders(auth);
  }

  @Post('checkout')
  checkout(@Body() dto: CheckoutDto, @Headers('authorization') auth: string) {
    return this.salesService.checkout(dto, auth);
  }

  @Put('orders/:id/status')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStatusDto,
    @Headers('authorization') auth: string,
  ) {
    return this.salesService.updateOrderStatus(id, dto.status, auth);
  }

  @Post('orders/:id/report')
  createReport(
    @Param('id', ParseIntPipe) id: number,
    @Headers('authorization') auth: string,
  ) {
    return this.salesService.createReport(id, auth);
  }

  @Get('reports/orders')
  getOrderReports(@Headers('authorization') auth: string) {
    return this.salesService.getOrderReports(auth);
  }

  @Get('reports/orders/:id')
  getOrderReport(@Param('id', ParseIntPipe) id: number, @Headers('authorization') auth: string) {
    return this.salesService.getOrderReport(id, auth);
  }

  @Get('reports/products')
  getProductReports(@Headers('authorization') auth: string) {
    return this.salesService.getProductReports(auth);
  }

  @Get('reports/products/:id')
  getProductReport(@Param('id', ParseIntPipe) id: number, @Headers('authorization') auth: string) {
    return this.salesService.getProductReport(id, auth);
  }
}