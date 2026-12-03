// import { useEffect, useState } from 'react'

// function CallApi() {
//     const [title, setTitle] = useState('')
//     const [userId, setUserId] = useState('')
//     const [body, setBody] = useState('')
//     const [requestPayload, setRequestPayload] = useState(null)
//     const [createdPost, setCreatedPost] = useState(null)
//     const [error, setError] = useState('')
//     const [isSubmitting, setIsSubmitting] = useState(false)

//     useEffect(() => {
//         if (!requestPayload) {
//             return
//         }

//         let isCurrentRequest = true

//         async function createPost() {
//             setIsSubmitting(true)

//             try {
//                 const response = await fetch('https://jsonplaceholder.typicode.com/posts', {
//                     method: 'POST',
//                     body: JSON.stringify(requestPayload),
//                     headers: {
//                         'Content-type': 'application/json; charset=UTF-8',
//                     },
//                 })

//                 if (!response.ok) {
//                     throw new Error(`Request failed with status ${response.status}`)
//                 }

//                 const data = await response.json()
//                 if (isCurrentRequest) {
//                     setCreatedPost({
//                         userId: data.userId,
//                         id: data.id,
//                         title: data.title,
//                         body: data.body,
//                     })
//                 }
//             } catch (requestError) {
//                 if (isCurrentRequest) {
//                     setError(
//                         requestError instanceof Error
//                             ? requestError.message
//                             : 'Unable to create the post.',
//                     )
//                 }
//             } finally {
//                 if (isCurrentRequest) {
//                     setIsSubmitting(false)
//                 }
//             }
//         }

//         createPost()

//         return () => {
//             isCurrentRequest = false
//         }
//     }, [requestPayload])

//     function handleSubmit(event) {
//         event.preventDefault()
//         setCreatedPost(null)
//         setError('')
//         setRequestPayload({
//             title: title.trim(),
//             userId: Number(userId),
//             body: body.trim(),
//         })
//     }

//     return (
//         <main>
//             <h1>Create a Post</h1>
//             <form onSubmit={handleSubmit}>
//                 <div>
//                     <label htmlFor="post-title">Title</label>
//                     <input
//                         id="post-title"
//                         name="title"
//                         value={title}
//                         onChange={(event) => setTitle(event.target.value)}
//                         required
//                     />
//                 </div>

//                 <div>
//                     <label htmlFor="post-user-id">User ID</label>
//                     <input
//                         id="post-user-id"
//                         name="userId"
//                         type="number"
//                         min="1"
//                         step="1"
//                         value={userId}
//                         onChange={(event) => setUserId(event.target.value)}
//                         required
//                     />
//                 </div>

//                 <div>
//                     <label htmlFor="post-body">Body</label>
//                     <textarea
//                         id="post-body"
//                         name="body"
//                         value={body}
//                         onChange={(event) => setBody(event.target.value)}
//                         required
//                     />
//                 </div>

//                 <button type="submit" disabled={isSubmitting}>
//                     {isSubmitting ? 'Creating post...' : 'Create post'}
//                 </button>
//             </form>

//             {error && <p role="alert">Could not create post: {error}</p>}
//             {createdPost && (
//                 <section aria-live="polite">
//                     <h2>Created post response</h2>
//                     <pre>{JSON.stringify(createdPost, null, 2)}</pre>
//                 </section>
//             )}
//         </main>
//     )
// }

// export default CallApi;