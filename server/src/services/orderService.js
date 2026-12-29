import Order from "../models/order.model.js";
import OrderItem from "../models/orderItems.model.js";
import { createAddress, findOwnAddress } from "./address.service.js";
import { findUserCart } from "./cart.service.js";
import AppError from "../utils/AppError.js";

async function createOrder(user, shippingAddress) {
  const cart = await findUserCart(user._id);
  if (!cart.items.length) throw new AppError(409, "Your cart is empty");
  if (!cart.canCheckout) throw new AppError(409, "Some items in your cart are no longer available");

  const address = shippingAddress._id
    ? await findOwnAddress(user._id, shippingAddress._id)
    : await createAddress(user._id, shippingAddress);
  const orderItems = [];

  for (const item of cart.items) {
    const orderItem = new OrderItem({
      price: item.price,
      product: item.product._id,
      size: item.size,
      quantity: item.quantity,
      userId: user._id,
      discountedPrice: item.discountedPrice,
    });
    const createdOrderItem = await orderItem.save();
    orderItems.push(createdOrderItem);
  }
  const createdOrder = new Order({
    user,
    orderItems,
    totalPrice: cart.totalPrice,
    totalDiscountedPrice: cart.totalDiscountedPrice,
    discount: cart.discount,
    totalItem: cart.totalItems,
    shippingAddress: address,
  });
  const savedOrder = await createdOrder.save();
  return savedOrder;
}

async function placeOrder(orderId){
   const order = await findOrderById(orderId);

   order.orderStatus = "PLACED";
   order.paymentDetails.status = "COMPLETED";

   return await order.save()
}

async function confirmOrder(orderId){
    const order = await findOrderById(orderId);
 
    order.orderStatus = "CONFIRMED";
 
    return await order.save()
 }

 async function shipOrder(orderId){
    const order = await findOrderById(orderId);
 
    order.orderStatus = "SHIPPED";
 
    return await order.save()
 }

 async function deliverOrder(orderId){
    const order = await findOrderById(orderId);
 
    order.orderStatus = "DELIVERED";
 
    return await order.save()
 }

 async function cancelOrder(orderId){
    const order = await findOrderById(orderId);
 
    order.orderStatus = "CANCELLED";
 
    return await order.save()
 }

 async function findOrderById(orderId){
    const order = await Order.findById(orderId)
    .populate("user")
    .populate({
        path:"orderItems",
        populate:{
            path:"product"
        }})
    .populate("shippingAddress")
    if (!order) throw new AppError(404, "Order not found");
    return order
 }

async function userOrderHistory(userId){
    return Order.find({user:userId,orderStatus:"PLACED"})
    .populate({
        path:"orderItems",
        populate:{
            path:"product"
        }})
    .lean()
}

async function getAllOrders(){
    return Order.find()
    .populate({
    path:"orderItems",
        populate:{				
        path:"product"
    }})
    .lean()
}

async function deleteOrder(orderId){
	const order = await findOrderById(orderId);
	await Order.findByIdAndDelete(order._id)
	return order
}

export{
	createOrder,
	placeOrder,
	confirmOrder,
	shipOrder,
	deliverOrder,
	cancelOrder,
	findOrderById,
	userOrderHistory,
	getAllOrders,
	deleteOrder
}


