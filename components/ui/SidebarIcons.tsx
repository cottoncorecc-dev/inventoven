import React from "react";
import {
  FiActivity,
  FiBarChart2,
  FiBell,
  FiBriefcase,
  FiCheckSquare,
  FiClock,
  FiCreditCard,
  FiDollarSign,
  FiGlobe,
  FiHome,
  FiLayers,
  FiMonitor,
  FiPackage,
  FiRotateCcw,
  FiSettings,
  FiShield,
  FiShoppingBag,
  FiShoppingCart,
  FiUsers,
} from "react-icons/fi";

export function SidebarIcon({
  iconKey,
  className = "h-4 w-4",
}: {
  iconKey: string;
  className?: string;
}) {
  switch (iconKey) {
    case "dashboard":
      return <FiHome className={className} />;
    case "businesses":
      return <FiBriefcase className={className} />;
    case "subscriptions":
      return <FiLayers className={className} />;
    case "plans":
      return <FiPackage className={className} />;
    case "payments":
      return <FiCreditCard className={className} />;
    case "trials":
      return <FiClock className={className} />;
    case "website":
      return <FiGlobe className={className} />;
    case "currencies":
      return <FiDollarSign className={className} />;
    case "notifications":
      return <FiBell className={className} />;
    case "reports":
      return <FiBarChart2 className={className} />;
    case "admins":
    case "users":
      return <FiShield className={className} />;
    case "settings":
      return <FiSettings className={className} />;
    case "inventory":
      return <FiPackage className={className} />;
    case "purchases":
      return <FiShoppingBag className={className} />;
    case "sales":
      return <FiShoppingCart className={className} />;
    case "pos":
      return <FiMonitor className={className} />;
    case "customers":
      return <FiUsers className={className} />;
    case "verification":
      return <FiCheckSquare className={className} />;
    case "returns":
      return <FiRotateCcw className={className} />;
    case "accounts":
      return <FiDollarSign className={className} />;
    case "activity":
      return <FiActivity className={className} />;
    default:
      return <FiHome className={className} />;
  }
}
