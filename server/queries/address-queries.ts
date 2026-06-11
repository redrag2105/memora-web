import { fetchClient } from "@/lib/api-client";
import { Address } from "@/types/address-types";
import { ApiResponse } from "@/types/cart-types";

export async function getAddresses(): Promise<Address[]> {
  try {
    const response = await fetchClient<ApiResponse<Address[]> | Address[]>(
      "/addresses",
    );
    if (response && typeof response === "object" && "data" in response) {
      return Array.isArray(response.data) ? response.data : [];
    }
    return Array.isArray(response) ? response : [];
  } catch (error) {
    console.error("Error fetching addresses:", error);
    return [];
  }
}

export async function getAddressById(id: string): Promise<Address | null> {
  try {
    const response = await fetchClient<ApiResponse<Address> | Address>(
      `/addresses/${id}`,
    );
    if (
      response &&
      typeof response === "object" &&
      "data" in response &&
      !Array.isArray(response.data)
    ) {
      return response.data;
    }
    return response as Address;
  } catch (error) {
    console.error("Error fetching address:", error);
    return null;
  }
}
