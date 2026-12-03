function ProductCard({ name, age, image }) {
    return (
        <div className="product-card">
            <div className="badge">Hi</div>
            <p className="subtitle">This is from product component</p>
            <h2>{name}</h2>
            <p className="age">Age: {age}</p>
            <img src={image} alt={name} className="product-image" />
        </div>
    )
}

export default ProductCard
