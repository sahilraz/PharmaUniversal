import Category from "../models/Category.js";

async function seedCategory() {
    const categories = await Category.find();
    if (categories.length === 0) {
        const defaultCategories = [
            { name: "AntiDepressants", label: "Anti Depressants", slug: "anti-depressants", image: "https://i.ibb.co/XZHTypxK/IMG-20260808-022719.png" },
            { name: "Anxiety", label: "Anxiety Medications", slug: "anxiety", image: "https://i.ibb.co/Y7Hc1x1n/IMG-20260808-022656.png" },
            { name: "Painkillers", label: "Pain Medications", slug: "pain-treatment", image: "https://i.ibb.co/VYvsPFqS/IMG-20260808-022823.png" },
            { name: "Sleeping Pills", label: "Sleeping Pills", slug: "sleeping-pills", image: "https://i.ibb.co/Q3XxSDFy/sleeping-pills-800x600-full.jpg" },
        ];
        await Category.insertMany(defaultCategories);
        console.log('Default categories seeded');
    }
}

export default seedCategory;