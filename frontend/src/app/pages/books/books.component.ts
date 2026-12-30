import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { LibraryApiService } from '../../services/library-api.service';

@Component({
  selector: 'app-books',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './books.component.html',
  styleUrl: './books.component.css'
})
export class BooksComponent implements OnInit {

  showForm = false;
  editingIndex: number | null = null;

  newBook: any = {
    isbn: '',
    title: '',
    authorName: '',
    publisher: '',
    category: '',
    publicationYear: ''
  };

  books: any[] = [];
  searchText = '';

  // Google Books API integration (public book catalogue search)
  googleQuery = '';
  googleApiKey = localStorage.getItem('googleBooksApiKey') || '';
  googleResults: any[] = [];
  googleLoading = false;
  googleError = '';
  googleSearched = false;

  constructor(private libraryApi: LibraryApiService, private http: HttpClient) {}

  ngOnInit(): void {
    this.loadBooks();
  }

  loadBooks(): void {
    this.libraryApi.getBooks().subscribe({
      next: (data) => {
        this.books = data;
      },
      error: (error) => {
        console.error('Unable to load books:', error);
        alert('Unable to load books. Please try again.');
      }
    });
  }

  openForm(): void {
    this.showForm = true;
    this.editingIndex = null;
    this.resetForm();
  }

  closeForm(): void {
    this.showForm = false;
    this.editingIndex = null;
    this.resetForm();
  }

  addBook(): void {
    const bookData = {
      ...this.newBook,
      publicationYear: Number(this.newBook.publicationYear)
    };

    if (this.editingIndex !== null) {
      const bookId = this.books[this.editingIndex].bookId;

      this.libraryApi.updateBook(bookId, bookData).subscribe({
        next: () => {
          alert('Book updated successfully!');
          this.loadBooks();
          this.closeForm();
        },
        error: (error) => {
          console.error(error);
          alert(error.error?.message || 'Unable to update book.');
        }
      });

    } else {
      this.libraryApi.addBook(bookData).subscribe({
        next: () => {
          alert('Book added successfully!');
          this.loadBooks();
          this.closeForm();
        },
        error: (error) => {
          console.error(error);
          alert(error.error?.message || 'Unable to add book.');
        }
      });
    }
  }

  editBook(index: number): void {
    this.editingIndex = index;
    this.newBook = { ...this.books[index] };
    this.showForm = true;
  }

  deleteBook(index: number): void {
    const book = this.books[index];

    if (confirm('Are you sure you want to delete this book?')) {
      this.libraryApi.deleteBook(book.bookId).subscribe({
        next: () => {
          alert('Book deleted successfully!');
          this.loadBooks();
        },
        error: (error) => {
          console.error(error);
          alert(error.error?.message || 'Unable to delete book.');
        }
      });
    }
  }


  get filteredBooks(): any[] {
    const query = this.searchText.trim().toLowerCase();
    if (!query) return this.books;

    return this.books.filter(book =>
      book.title?.toLowerCase().includes(query) ||
      book.authorName?.toLowerCase().includes(query) ||
      book.isbn?.toLowerCase().includes(query)
    );
  }


  saveGoogleApiKey(): void {
    localStorage.setItem('googleBooksApiKey', this.googleApiKey.trim());
    alert('Google Books API key saved in this browser.');
  }

  searchGoogleBooks(): void {
    const query = this.googleQuery.trim();
    if (!this.googleApiKey.trim()) {
      this.googleError = 'Add your Google Books API key above and click Save API Key before searching.';
      this.googleResults = [];
      return;
    }
    if (!query) {
      this.googleError = 'Enter a book title, author or ISBN to search.';
      this.googleResults = [];
      return;
    }

    this.googleLoading = true;
    this.googleError = '';
    this.googleSearched = true;

    let params = new HttpParams()
      .set('q', query)
      .set('maxResults', '10')
      .set('printType', 'books');

    if (this.googleApiKey.trim()) {
      params = params.set('key', this.googleApiKey.trim());
    }

    this.http.get<any>('https://www.googleapis.com/books/v1/volumes', { params }).subscribe({
      next: (response) => {
        this.googleResults = (response.items || []).map((item: any) => ({
          id: item.id,
          title: item.volumeInfo?.title || 'Untitled',
          authors: item.volumeInfo?.authors || [],
          publisher: item.volumeInfo?.publisher || '',
          publishedDate: item.volumeInfo?.publishedDate || '',
          description: item.volumeInfo?.description || '',
          thumbnail: item.volumeInfo?.imageLinks?.thumbnail || '',
          identifiers: item.volumeInfo?.industryIdentifiers || []
        }));
        if (!this.googleResults.length) this.googleError = 'No books found. Try another search.';
        this.googleLoading = false;
      },
      error: (error) => {
        console.error('Google Books API error:', error);
        this.googleError = error.status === 403
          ? 'API key or quota issue. Check your Google Books API key and API restrictions.'
          : 'Unable to contact Google Books right now. Check your internet connection and try again.';
        this.googleResults = [];
        this.googleLoading = false;
      }
    });
  }

  useGoogleBook(book: any): void {
    const isbn = book.identifiers?.find((id: any) => id.type === 'ISBN_13')?.identifier
      || book.identifiers?.find((id: any) => id.type === 'ISBN_10')?.identifier
      || '';
    const yearMatch = String(book.publishedDate || '').match(/\d{4}/);

    this.newBook = {
      isbn,
      title: book.title,
      authorName: book.authors.join(', '),
      publisher: book.publisher,
      category: 'Other',
      publicationYear: yearMatch ? Number(yearMatch[0]) : ''
    };
    this.editingIndex = null;
    this.showForm = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  resetForm(): void {
    this.newBook = {
      isbn: '',
      title: '',
      authorName: '',
      publisher: '',
      category: '',
      publicationYear: ''
    };
  }
}