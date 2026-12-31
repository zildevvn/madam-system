import { useState, useEffect, useMemo } from 'react';
import productService from '../../services/productService';
import { useAppSelector } from '../../store/hooks';
import { normalizeString } from '../../shared/utils/stringUtils';

/**
 * usePaymentProductSearch: Manages product catalog loading (from Redux store with API fallback)
 * and search filtering for adding new items inside PaymentModal.
 */
export const usePaymentProductSearch = () => {
    const storeProducts = useAppSelector(state => state.product?.products || []);
    const [fallbackProducts, setFallbackProducts] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [showProductSearch, setShowProductSearch] = useState(false);

    useEffect(() => {
        if (storeProducts.length > 0) {
            return;
        }

        let isMounted = true;
        productService
            .getProducts()
            .then(res => {
                if (isMounted) {
                    setFallbackProducts(res.data || []);
                }
            })
            .catch(console.error);

        return () => {
            isMounted = false;
        };
    }, [storeProducts.length]);

    const allProducts = storeProducts.length > 0 ? storeProducts : fallbackProducts;

    const filteredProducts = useMemo(() => {
        if (!searchQuery) {
            return [];
        }

        const query = normalizeString(searchQuery);

        return allProducts
            .filter(
                p =>
                    normalizeString(p.name).includes(query) ||
                    (p.name_vi && normalizeString(p.name_vi).includes(query))
            )
            .slice(0, 5);
    }, [allProducts, searchQuery]);

    return {
        allProducts,
        searchQuery,
        setSearchQuery,
        showProductSearch,
        setShowProductSearch,
        filteredProducts
    };
};
