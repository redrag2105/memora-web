"use server";

export async function getProvinces() {
  try {
    const response = await fetch("https://dev-online-gateway.ghn.vn/shiip/public-api/master-data/province", {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "Token": process.env.GHN_TOKEN || "d6e3dccb-6289-11ea-8b85-c60e4edfe802", // Fallback to provided example
      },
    });
    return await response.json();
  } catch (error) {
    console.error("Failed to fetch provinces", error);
    return { code: 500, message: "Error", data: [] };
  }
}

export async function getDistricts(provinceId: number) {
  try {
    // Both GET with body or POST are handled by GHN. Let's use POST
    const response = await fetch("https://dev-online-gateway.ghn.vn/shiip/public-api/master-data/district", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Token": process.env.GHN_TOKEN || "d6e3dccb-6289-11ea-8b85-c60e4edfe802",
      },
      body: JSON.stringify({ province_id: provinceId })
    });
    return await response.json();
  } catch (error) {
    console.error("Failed to fetch districts", error);
    return { code: 500, message: "Error", data: [] };
  }
}

export async function getWards(districtId: number) {
  try {
    const response = await fetch("https://dev-online-gateway.ghn.vn/shiip/public-api/master-data/ward", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Token": process.env.GHN_TOKEN || "d6e3dccb-6289-11ea-8b85-c60e4edfe802",
      },
      body: JSON.stringify({ district_id: districtId })
    });
    return await response.json();
  } catch (error) {
    console.error("Failed to fetch wards", error);
    return { code: 500, message: "Error", data: [] };
  }
}
